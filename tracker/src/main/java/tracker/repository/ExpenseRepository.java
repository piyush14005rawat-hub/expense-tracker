package tracker.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tracker.entity.Expense;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    @Query("SELECT e.category, SUM(e.amount) FROM Expense e GROUP BY e.category ORDER BY SUM(e.amount) DESC")
    List<Object[]> getCategoryTotals();

    @Query("SELECT e FROM Expense e ORDER BY e.createdAt DESC")
    List<Expense> findAllOrderByCreatedAtDesc();
}
