import "server-only"

interface MysqlErrorShape {
  code?: string
  errno?: number
  sqlState?: string
  sqlMessage?: string
  message?: string
}

/**
 * Maps MySQL / MariaDB error codes and trigger SIGNAL errors into
 * clean, user-friendly messages for UI feedback and rubric testing (Section 2.6).
 */
export function mapDatabaseError(error: unknown, fallback = "A database error occurred. Please try again."): string {
  if (!error || typeof error !== "object") {
    return fallback
  }

  const err = error as MysqlErrorShape
  const raw = err.sqlMessage ?? err.message ?? ""

  // Custom Business Rule SIGNAL from MySQL Triggers
  if (err.sqlState === "45000" || err.errno === 1644) {
    return raw || "This action violates a library borrowing business rule."
  }

  // Duplicate key (UNIQUE constraint violation)
  if (err.code === "ER_DUP_ENTRY" || err.errno === 1062) {
    if (raw.includes("uq_user_email") || raw.toLowerCase().includes("email")) {
      return "An account with this email address already exists."
    }
    if (raw.includes("uq_book_isbn") || raw.toLowerCase().includes("isbn")) {
      return "A book with this ISBN already exists in the catalog."
    }
    if (raw.includes("uq_category_name") || raw.toLowerCase().includes("category_name")) {
      return "A category with this name already exists."
    }
    if (raw.includes("uq_fine_detail")) {
      return "A fine record already exists for this borrowed book copy."
    }
    if (raw.includes("uq_borrowing_copy")) {
      return "This book copy is already included in the borrowing request."
    }
    return "This record already exists and violates a unique constraint."
  }

  // Foreign key delete/update restricted (parent row referenced by child)
  if (err.code === "ER_ROW_IS_REFERENCED_2" || err.errno === 1451) {
    return "Cannot delete this record because it is linked to existing book copies, borrowings, or fines."
  }

  // Foreign key missing parent row
  if (err.code === "ER_NO_REFERENCED_ROW_2" || err.errno === 1452) {
    return "Referenced record does not exist. Please refresh and try again."
  }

  // CHECK constraint violated (MySQL 8: 3819, MariaDB: 4025)
  if (
    err.code === "ER_CHECK_CONSTRAINT_VIOLATED" ||
    err.errno === 3819 ||
    err.errno === 4025
  ) {
    return "Submitted value violates a database CHECK constraint."
  }

  // Connection refused (XAMPP MySQL stopped)
  if (err.code === "ECONNREFUSED" || err.code === "PROTOCOL_CONNECTION_LOST") {
    return "Unable to connect to MySQL. Please ensure the MySQL service is started in XAMPP."
  }

  // Unknown database (schema.sql not imported yet)
  if (err.code === "ER_BAD_DB_ERROR" || err.errno === 1049) {
    return "Database 'lbbms' was not found. Please import database/schema.sql in phpMyAdmin."
  }

  return fallback
}
