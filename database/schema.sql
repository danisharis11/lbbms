-- ============================================================================
-- BIT20803 Database System (Semester I 2026/2027) - Group 5
-- Library Book Borrowing Management System (LBBMS)
-- Database Schema (DDL) - Strictly 8 Normalized Entities (3NF)
-- Compatible with MySQL 8.x & MariaDB (XAMPP)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS lbbms
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lbbms;

-- Drop tables in reverse dependency order for clean re-import
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS FINE;
DROP TABLE IF EXISTS EXTENSION_REQUEST;
DROP TABLE IF EXISTS BORROWING_DETAIL;
DROP TABLE IF EXISTS BORROWING;
DROP TABLE IF EXISTS BOOK_COPY;
DROP TABLE IF EXISTS BOOK;
DROP TABLE IF EXISTS CATEGORY;
DROP TABLE IF EXISTS `USER`;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. USER
CREATE TABLE `USER` (
  User_ID        INT AUTO_INCREMENT PRIMARY KEY,
  Full_Name      VARCHAR(120) NOT NULL,
  Email          VARCHAR(150) NOT NULL,
  Password       VARCHAR(255) NOT NULL,
  Contact_Number VARCHAR(25)  NOT NULL,
  User_Role      VARCHAR(20)  NOT NULL DEFAULT 'User',
  CONSTRAINT uq_user_email UNIQUE (Email),
  CONSTRAINT chk_user_role CHECK (User_Role IN ('Admin', 'User'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. CATEGORY
CREATE TABLE CATEGORY (
  Category_ID   INT AUTO_INCREMENT PRIMARY KEY,
  Category_Name VARCHAR(100) NOT NULL,
  CONSTRAINT uq_category_name UNIQUE (Category_Name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. BOOK
CREATE TABLE BOOK (
  Book_ID     INT AUTO_INCREMENT PRIMARY KEY,
  Category_ID INT          NOT NULL,
  Title       VARCHAR(200) NOT NULL,
  Author      VARCHAR(150) NOT NULL,
  Publisher   VARCHAR(150) NOT NULL,
  ISBN        VARCHAR(30)  NOT NULL,
  CONSTRAINT uq_book_isbn UNIQUE (ISBN),
  CONSTRAINT fk_book_category
    FOREIGN KEY (Category_ID) REFERENCES CATEGORY (Category_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. BOOK_COPY
CREATE TABLE BOOK_COPY (
  Copy_ID             INT AUTO_INCREMENT PRIMARY KEY,
  Book_ID             INT         NOT NULL,
  Availability_Status VARCHAR(20) NOT NULL DEFAULT 'Available',
  CONSTRAINT chk_copy_status CHECK (Availability_Status IN ('Available', 'Borrowed')),
  CONSTRAINT fk_copy_book
    FOREIGN KEY (Book_ID) REFERENCES BOOK (Book_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. BORROWING
CREATE TABLE BORROWING (
  Borrowing_ID     INT AUTO_INCREMENT PRIMARY KEY,
  User_ID          INT         NOT NULL,
  Admin_ID         INT         NULL,
  Request_Date     DATE        NOT NULL,
  Approval_Date    DATE        NULL,
  Borrowing_Date   DATE        NULL,
  Borrowing_Status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  CONSTRAINT chk_borrowing_status
    CHECK (Borrowing_Status IN ('Pending', 'Approved', 'Rejected', 'Cancelled', 'Returned')),
  CONSTRAINT fk_borrowing_user
    FOREIGN KEY (User_ID) REFERENCES `USER` (User_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_borrowing_admin
    FOREIGN KEY (Admin_ID) REFERENCES `USER` (User_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. BORROWING_DETAIL (Associative Entity resolving BORROWING M:N BOOK_COPY)
CREATE TABLE BORROWING_DETAIL (
  Detail_ID    INT AUTO_INCREMENT PRIMARY KEY,
  Borrowing_ID INT  NOT NULL,
  Copy_ID      INT  NOT NULL,
  Due_Date     DATE NULL,
  Return_Date  DATE NULL,
  CONSTRAINT uq_borrowing_copy UNIQUE (Borrowing_ID, Copy_ID),
  CONSTRAINT fk_detail_borrowing
    FOREIGN KEY (Borrowing_ID) REFERENCES BORROWING (Borrowing_ID)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_detail_copy
    FOREIGN KEY (Copy_ID) REFERENCES BOOK_COPY (Copy_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. EXTENSION_REQUEST
CREATE TABLE EXTENSION_REQUEST (
  Extension_ID       INT AUTO_INCREMENT PRIMARY KEY,
  Detail_ID          INT         NOT NULL,
  Admin_ID           INT         NULL,
  Request_Date       DATE        NOT NULL,
  Requested_Due_Date DATE        NOT NULL,
  Approval_Status    VARCHAR(20) NOT NULL DEFAULT 'Pending',
  CONSTRAINT chk_extension_status
    CHECK (Approval_Status IN ('Pending', 'Approved', 'Rejected')),
  CONSTRAINT fk_extension_detail
    FOREIGN KEY (Detail_ID) REFERENCES BORROWING_DETAIL (Detail_ID)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_extension_admin
    FOREIGN KEY (Admin_ID) REFERENCES `USER` (User_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. FINE (1:0..1 with BORROWING_DETAIL via UNIQUE Detail_ID)
CREATE TABLE FINE (
  Fine_ID        INT AUTO_INCREMENT PRIMARY KEY,
  Detail_ID      INT           NOT NULL,
  Fine_Amount    DECIMAL(8, 2) NOT NULL,
  Fine_Date      DATE          NOT NULL,
  Payment_Status VARCHAR(20)   NOT NULL DEFAULT 'Unpaid',
  CONSTRAINT uq_fine_detail UNIQUE (Detail_ID),
  CONSTRAINT chk_fine_amount CHECK (Fine_Amount >= 0.00),
  CONSTRAINT chk_fine_status CHECK (Payment_Status IN ('Unpaid', 'Paid')),
  CONSTRAINT fk_fine_detail
    FOREIGN KEY (Detail_ID) REFERENCES BORROWING_DETAIL (Detail_ID)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Performance Indexes for Catalog Search & Admin Reports
CREATE INDEX idx_book_category ON BOOK (Category_ID);
CREATE INDEX idx_book_title ON BOOK (Title);
CREATE INDEX idx_copy_book_status ON BOOK_COPY (Book_ID, Availability_Status);
CREATE INDEX idx_borrowing_user_status ON BORROWING (User_ID, Borrowing_Status);
CREATE INDEX idx_detail_copy_return ON BORROWING_DETAIL (Copy_ID, Return_Date);
CREATE INDEX idx_detail_due_return ON BORROWING_DETAIL (Due_Date, Return_Date);
CREATE INDEX idx_extension_status ON EXTENSION_REQUEST (Approval_Status);
CREATE INDEX idx_fine_payment_status ON FINE (Payment_Status);

-- ============================================================================
-- DATABASE TRIGGERS (Enforcing Business Rules 1 & 7 at the DBMS Level)
-- ============================================================================
DROP TRIGGER IF EXISTS trg_borrowing_detail_before_insert;

DELIMITER $$

CREATE TRIGGER trg_borrowing_detail_before_insert
BEFORE INSERT ON BORROWING_DETAIL
FOR EACH ROW
BEGIN
  DECLARE v_user_id INT;
  DECLARE v_status VARCHAR(20);
  DECLARE v_active_copy_loans INT DEFAULT 0;
  DECLARE v_user_active_and_pending INT DEFAULT 0;

  SELECT User_ID, Borrowing_Status
    INTO v_user_id, v_status
    FROM BORROWING
   WHERE Borrowing_ID = NEW.Borrowing_ID;

  IF v_status IN ('Pending', 'Approved') AND NEW.Return_Date IS NULL THEN
    -- Business Rule 7: Single Active Borrowing Loan per Copy
    SELECT COUNT(*)
      INTO v_active_copy_loans
      FROM BORROWING_DETAIL
      INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
     WHERE BORROWING_DETAIL.Copy_ID = NEW.Copy_ID
       AND BORROWING.Borrowing_Status = 'Approved'
       AND BORROWING_DETAIL.Return_Date IS NULL;

    IF v_active_copy_loans > 0 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Business Rule 7 violated: This physical book copy already has an active borrowing record.';
    END IF;

    -- Business Rule 1: Maximum Borrowing Limit (3 active + pending copies per user)
    SELECT COUNT(*)
      INTO v_user_active_and_pending
      FROM BORROWING_DETAIL
      INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
     WHERE BORROWING.User_ID = v_user_id
       AND (
         BORROWING.Borrowing_Status = 'Pending'
         OR (BORROWING.Borrowing_Status = 'Approved' AND BORROWING_DETAIL.Return_Date IS NULL)
       );

    IF v_user_active_and_pending >= 3 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Business Rule 1 violated: Maximum borrowing limit of 3 book copies reached.';
    END IF;
  END IF;
END$$

DELIMITER ;
