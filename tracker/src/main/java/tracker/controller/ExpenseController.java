package tracker.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tracker.entity.Expense;
import tracker.repository.ExpenseRepository;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/expense")
@CrossOrigin(origins = "*")
public class ExpenseController {

    @Autowired
    private ExpenseRepository expenseRepository;

    // ── CRUD ────────────────────────────────────────────────────────────────

    @PostMapping
    public ResponseEntity<ApiResponse<Expense>> addExpense(@RequestBody Expense expense) {
        Expense saved = expenseRepository.save(expense);
        return ResponseEntity.ok(ApiResponse.success("Expense added", saved));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<Expense>>> getAllExpenses() {
        List<Expense> list = expenseRepository.findAllOrderByCreatedAtDesc();
        return ResponseEntity.ok(ApiResponse.success("Fetched " + list.size() + " expenses", list));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<Expense>> getExpense(@PathVariable Long id) {
        return expenseRepository.findById(id)
                .map(e -> ResponseEntity.ok(ApiResponse.success("Found", e)))
                .orElse(ResponseEntity.status(404).body(ApiResponse.error("Expense not found")));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Expense>> updateExpense(@PathVariable Long id,
                                                               @RequestBody Expense updated) {
        return expenseRepository.findById(id).map(e -> {
            e.setTitle(updated.getTitle());
            e.setAmount(updated.getAmount());
            e.setCategory(updated.getCategory());
            e.setNote(updated.getNote());
            return ResponseEntity.ok(ApiResponse.success("Expense updated", expenseRepository.save(e)));
        }).orElse(ResponseEntity.status(404).body(ApiResponse.error("Expense not found")));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<String>> deleteExpense(@PathVariable Long id) {
        if (!expenseRepository.existsById(id))
            return ResponseEntity.status(404).body(ApiResponse.error("Expense not found"));
        expenseRepository.deleteById(id);
        return ResponseEntity.ok(ApiResponse.success("Expense deleted", "ID " + id + " removed"));
    }

    // ── ANALYTICS ───────────────────────────────────────────────────────────

    @GetMapping("/analytics")
    public ResponseEntity<ApiResponse<AnalyticsResponse>> getAnalytics() {
        List<Expense> expenses = expenseRepository.findAll();

        if (expenses.isEmpty())
            return ResponseEntity.ok(ApiResponse.success("No data", null));

        double total   = expenses.stream().mapToDouble(Expense::getAmount).sum();
        double average = total / expenses.size();
        double highest = expenses.stream().mapToDouble(Expense::getAmount).max().orElse(0);
        double lowest  = expenses.stream().mapToDouble(Expense::getAmount).min().orElse(0);
        double spikeThreshold = average * 1.5;

        List<String> spikes = expenses.stream()
                .filter(e -> e.getAmount() > spikeThreshold)
                .map(Expense::getTitle)
                .collect(Collectors.toList());

        Map<String, Double> categoryBreakdown = new LinkedHashMap<>();
        List<Object[]> catTotals = expenseRepository.getCategoryTotals();
        for (Object[] row : catTotals)
            categoryBreakdown.put((String) row[0], ((Number) row[1]).doubleValue());

        Expense topExpense = expenses.stream()
                .max(Comparator.comparingDouble(Expense::getAmount))
                .orElse(null);

        AnalyticsResponse analytics = new AnalyticsResponse(
                total, average, highest, lowest,
                expenses.size(), spikeThreshold, spikes,
                categoryBreakdown, topExpense
        );

        return ResponseEntity.ok(ApiResponse.success("Analytics ready", analytics));
    }

    // ── INNER DTOs ───────────────────────────────────────────────────────────

    static class ApiResponse<T> {
        private String status;
        private String message;
        private T data;
        private LocalDateTime timestamp;

        private ApiResponse(String status, String message, T data) {
            this.status = status;
            this.message = message;
            this.data = data;
            this.timestamp = LocalDateTime.now();
        }

        static <T> ApiResponse<T> success(String message, T data) {
            return new ApiResponse<>("success", message, data);
        }

        static <T> ApiResponse<T> error(String message) {
            return new ApiResponse<>("error", message, null);
        }

        public String getStatus() { return status; }
        public String getMessage() { return message; }
        public T getData() { return data; }
        public LocalDateTime getTimestamp() { return timestamp; }
    }

    static class AnalyticsResponse {
        private double total, average, highest, lowest, spikeThreshold;
        private int count;
        private List<String> spikeExpenses;
        private Map<String, Double> categoryBreakdown;
        private Expense topExpense;

        AnalyticsResponse(double total, double average, double highest, double lowest,
                          int count, double spikeThreshold, List<String> spikeExpenses,
                          Map<String, Double> categoryBreakdown, Expense topExpense) {
            this.total = total; this.average = average; this.highest = highest;
            this.lowest = lowest; this.count = count; this.spikeThreshold = spikeThreshold;
            this.spikeExpenses = spikeExpenses; this.categoryBreakdown = categoryBreakdown;
            this.topExpense = topExpense;
        }

        public double getTotal() { return total; }
        public double getAverage() { return average; }
        public double getHighest() { return highest; }
        public double getLowest() { return lowest; }
        public int getCount() { return count; }
        public double getSpikeThreshold() { return spikeThreshold; }
        public List<String> getSpikeExpenses() { return spikeExpenses; }
        public Map<String, Double> getCategoryBreakdown() { return categoryBreakdown; }
        public Expense getTopExpense() { return topExpense; }
    }
}
