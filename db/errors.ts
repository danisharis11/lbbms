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

  const dbError = error as MysqlErrorShape
  const rawMessage = dbError.sqlMessage ?? dbError.message ?? ""

  // Custom Business Rule SIGNAL from MySQL Triggers
  if (dbError.sqlState === "45000" || dbError.errno === 1644) {
    return rawMessage || "This action violates a library borrowing business rule."
  }

  // Duplicate key (UNIQUE constraint violation)
  if (dbError.code === "ER_DUP_ENTRY" || dbError.errno === 1062) {
    if (rawMessage.includes("uq_user_email") || rawMessage.toLowerCase().includes("email")) {
      return "An account with this email address already exists."
    }
    if (rawMessage.includes("uq_book_isbn") || rawMessage.toLowerCase().includes("isbn")) {
      return "A book with this ISBN already exists in the catalog."
    }
    if (rawMessage.includes("uq_category_name") || rawMessage.toLowerCase().includes("category_name")) {
      return "A category with this name already exists."
    }
    if (rawMessage.includes("uq_fine_detail")) {
      return "A fine record already exists for this borrowed book copy."
    }
    if (rawMessage.includes("uq_borrowing_copy")) {
      return "This book copy is already included in the borrowing request."
    }
    return "This record already exists and violates a unique constraint."
  }

  // Foreign key delete/update restricted (parent row referenced by child)
  if (dbError.code === "ER_ROW_IS_REFERENCED_2" || dbError.errno === 1451) {
    return "Cannot delete this record because it is linked to existing book copies, borrowings, or fines."
  }

  // Foreign key missing parent row
  if (dbError.code === "ER_NO_REFERENCED_ROW_2" || dbError.errno === 1452) {
    return "Referenced record does not exist. Please refresh and try again."
  }

  // CHECK constraint violated (MySQL 8: 3819, MariaDB: 4025)
  if (
    dbError.code === "ER_CHECK_CONSTRAINT_VIOLATED" ||
    dbError.errno === 3819 ||
    dbError.errno === 4025
  ) {
    return "Submitted value violates a database CHECK constraint."
  }

  // Connection refused (XAMPP MySQL stopped)
  if (dbError.code === "ECONNREFUSED" || dbError.code === "PROTOCOL_CONNECTION_LOST") {
    return "Unable to connect to MySQL. Please ensure the MySQL service is started in XAMPP."
  }

  // Unknown database (schema.sql not imported yet)
  if (dbError.code === "ER_BAD_DB_ERROR" || dbError.errno === 1049) {
    return "Database 'lbbms' was not found. Please import database/schema.sql in phpMyAdmin."
  }

  return fallback
}
