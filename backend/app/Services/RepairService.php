<?php

namespace App\Services;

use App\Enums\RepairStatus;
use App\Models\Customer;
use App\Models\RepairRequest;
use App\Models\RepairStatusHistory;
use App\Models\User;
use App\Support\Phone;
use App\Support\PublicMedia;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RepairService
{
    public function submit(array $data, ?UploadedFile $photo): RepairRequest
    {
        return DB::transaction(function () use ($data, $photo) {
            $customer = Customer::query()->firstOrNew([
                'phone' => Phone::normalize($data['phone']),
            ]);
            $customer->fill([
                'first_name' => trim($data['first_name']),
                'last_name' => trim($data['last_name']),
                'email' => $data['email'] ?? $customer->email,
            ]);
            $customer->save();

            $repair = RepairRequest::query()->create([
                'reference' => $this->reference(),
                'customer_id' => $customer->id,
                'device_brand' => trim($data['device_brand']),
                'device_model' => trim($data['device_model']),
                'device_type' => $data['device_type'],
                'fault_type' => $data['fault_type'],
                'description' => trim($data['description']),
                'photo_path' => $photo ? PublicMedia::store($photo, 'repairs') : null,
                'preferred_contact' => $data['preferred_contact'],
                'status' => RepairStatus::NewRequest,
            ]);

            $this->history($repair, RepairStatus::NewRequest, 'Demande enregistrée.', null);

            return $repair->load(['customer', 'histories', 'quotes']);
        });
    }

    public function quote(RepairRequest $repair, array $data, User $user): RepairRequest
    {
        return DB::transaction(function () use ($repair, $data, $user) {
            $repair->quotes()->create([
                'diagnosis' => $data['diagnosis'],
                'amount' => $data['amount'],
                'notes' => $data['notes'] ?? null,
                'sent_at' => now(),
                'user_id' => $user->id,
            ]);

            $repair->diagnosis = $data['diagnosis'];
            $repair->quote_amount = $data['amount'];
            $repair->quote_notes = $data['notes'] ?? null;
            $repair->customer_approved_at = null;
            $repair->status = RepairStatus::QuoteSent;
            $repair->save();

            $this->history($repair, RepairStatus::QuoteSent, 'Devis enregistré.', $user->id);

            return $repair->fresh(['customer', 'histories.user', 'quotes.user']);
        });
    }

    public function approve(RepairRequest $repair, User $user): RepairRequest
    {
        if ($repair->quote_amount === null) {
            throw ValidationException::withMessages([
                'quote' => 'Enregistrez un devis avant de noter l’accord du client.',
            ]);
        }

        $repair->customer_approved_at = now();
        $repair->save();

        $quote = $repair->quotes()->latest('id')->first();

        if ($quote) {
            $quote->accepted_at = now();
            $quote->save();
        }

        $this->history($repair, $repair->status, 'Accord du client enregistré.', $user->id);

        return $repair->fresh(['customer', 'histories.user', 'quotes.user']);
    }

    public function changeStatus(RepairRequest $repair, RepairStatus $status, ?string $note, ?int $cost, User $user): RepairRequest
    {
        if ($status === RepairStatus::InRepair) {
            if ($repair->quote_amount === null) {
                throw ValidationException::withMessages([
                    'status' => 'Un devis est requis avant de commencer la réparation.',
                ]);
            }

            if ($repair->quote_amount > 0 && ! $repair->customer_approved_at) {
                throw ValidationException::withMessages([
                    'status' => 'Une réparation facturable nécessite l’accord du client sur le devis.',
                ]);
            }
        }

        $statusChanged = $repair->status !== $status;

        if ($statusChanged) {
            $repair->status = $status;
        }

        if ($cost !== null) {
            $repair->cost = $cost;
        }

        $repair->save();

        if ($statusChanged || $note || $cost !== null) {
            $this->history($repair, $repair->status, $note, $user->id);
        }

        return $repair->fresh(['customer', 'histories.user', 'quotes.user']);
    }

    private function history(RepairRequest $repair, RepairStatus $status, ?string $note, ?int $userId): void
    {
        RepairStatusHistory::query()->create([
            'repair_request_id' => $repair->id,
            'status' => $status,
            'note' => $note,
            'user_id' => $userId,
        ]);
    }

    private function reference(): string
    {
        do {
            $reference = 'REP-'.now()->format('Ymd').'-'.strtoupper(Str::random(4));
        } while (RepairRequest::query()->where('reference', $reference)->exists());

        return $reference;
    }
}
