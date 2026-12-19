"""LIFO bench stacks. Pure Python: no Flask or database code here."""


class BenchStack:
    """One jeepney bench. Index 0 = BOTTOM (front), last item = TOP (rear exit)."""

    def __init__(self, capacity=8, items=None):
        self.capacity = capacity
        self.items = list(items) if items else []

    def is_empty(self):
        return not self.items

    def is_full(self):
        return len(self.items) >= self.capacity

    def size(self):
        return len(self.items)

    def peek(self):
        return self.items[-1] if self.items else None

    def push(self, passenger):
        if self.is_full():
            raise ValueError("Bench full")
        self.items.append(passenger)

    def pop(self):
        return self.items.pop() if self.items else None


def seat_passenger(bench, name, stop, max_stops):
    """Push the rider only if they will not block whoever is already on TOP."""
    if not isinstance(stop, int) or stop < 1 or stop > max_stops:
        return False, "Invalid stop"
    if bench.is_full():
        return False, "Bench full"
    top = bench.peek()
    if top is not None and stop > top["stop"]:
        return False, f"Conflict: would block {top['name']}"
    bench.push({"name": name, "stop": stop})
    return True, f"{name} seated (Stop {stop})"


def alight(bench):
    if bench.is_empty():
        return False, "No passengers"
    return True, f"{bench.pop()['name']} alighted"


def choose_bench(bench_l, bench_r, name, stop, max_stops):
    """Try Left first, then Right."""
    for bench_id, bench in (("L", bench_l), ("R", bench_r)):
        ok, message = seat_passenger(bench, name, stop, max_stops)
        if ok:
            return True, bench_id, message
    return False, None, "No bench available, wait for next jeepney"


def unload_at_stop(bench_l, bench_r, standing, current_stop):
    """Pop matching TOP riders and drop matching standing riders."""
    alighted = []
    for bench in (bench_l, bench_r):
        while bench.peek() and bench.peek()["stop"] == current_stop:
            alighted.append(bench.pop())
    alighted += [r for r in standing if r["stop"] == current_stop]
    return alighted, [r for r in standing if r["stop"] != current_stop]
