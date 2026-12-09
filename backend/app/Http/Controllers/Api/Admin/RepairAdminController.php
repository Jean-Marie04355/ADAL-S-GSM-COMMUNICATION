<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\RepairStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RepairResource;
use App\Models\RepairRequest;
use App\Services\RepairService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RepairAdminController extends Controller
{
    public function index(Request $request)
    {
        $query = $this->filteredQuery($request);

        return RepairResource::collection($query->latest('id')->paginate(12)->withQueryString());
    }

    public function repairsReport(Request $request)
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $query = $this->filteredQuery($request);

        if (! $request->filled('status')) {
            $query->whereNotIn('status', [RepairStatus::Cancelled, RepairStatus::Refused]);
        }

        $repairs = $query->latest('id')->get();
        $completedStatuses = [RepairStatus::Repaired, RepairStatus::Returned];

        $summary = [
            'repairs_count' => $repairs->count(),
            'completed_count' => $repairs->filter(fn (RepairRequest $r) => in_array($r->status, $completedStatuses, true))->count(),
            'in_progress_count' => $repairs->filter(fn (RepairRequest $r) => ! in_array($r->status, $completedStatuses, true))->count(),
            'final_cost_sum' => (int) $repairs->sum(fn (RepairRequest $r) => $r->cost ?? 0),
            'quote_amount_sum' => (int) $repairs->sum(fn (RepairRequest $r) => $r->quote_amount ?? 0),
            'total_sum' => (int) $repairs->sum(fn (RepairRequest $r) => $r->cost ?? $r->quote_amount ?? 0),
        ];

        return response()->json([
            'summary' => $summary,
            'repairs' => RepairResource::collection($repairs)->resolve(),
        ]);
    }

    public function show(RepairRequest $repair)
    {
        return new RepairResource($repair->load(['customer', 'histories.user', 'quotes.user']));
    }

    public function quote(Request $request, RepairRequest $repair, RepairService $repairs)
    {
        $data = $request->validate([
            'diagnosis' => ['required', 'string', 'max:5000'],
            'amount' => ['required', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        return new RepairResource($repairs->quote($repair, $data, $request->user()));
    }

    public function approve(Request $request, RepairRequest $repair, RepairService $repairs)
    {
        return new RepairResource($repairs->approve($repair, $request->user()));
    }

    public function update(Request $request, RepairRequest $repair, RepairService $repairs)
    {
        $data = $request->validate([
            'status' => ['required', Rule::enum(RepairStatus::class)],
            'note' => ['nullable', 'string', 'max:1000'],
            'cost' => ['nullable', 'integer', 'min:0'],
        ]);

        $updated = $repairs->changeStatus(
            $repair,
            RepairStatus::from($data['status']),
            $data['note'] ?? null,
            array_key_exists('cost', $data) ? $data['cost'] : null,
            $request->user(),
        );

        return new RepairResource($updated);
    }

    private function filteredQuery(Request $request): Builder
    {
        $query = RepairRequest::query()->with(['customer', 'histories', 'quotes']);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->input('to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('reference', 'like', "%{$search}%")
                    ->orWhere('device_brand', 'like', "%{$search}%")
                    ->orWhere('device_model', 'like', "%{$search}%")
                    ->orWhereHas('customer', function ($customers) use ($search) {
                        $customers->where('phone', 'like', "%{$search}%")
                            ->orWhere('first_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%");
                    });
            });
        }

        return $query;
    }
}
