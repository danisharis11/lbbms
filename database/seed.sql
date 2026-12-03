-- ============================================================================
-- BIT20803 Database System (Semester I 2026/2027) - Group 5
-- Library Book Borrowing Management System (LBBMS)
-- Seed Data (DML) - Clean initial dataset (1 Admin + UTHM Course Books & Copies)
--
-- Default Admin Login Credential (hashed with bcryptjs cost=10):
--   Admin : admin@uthm.edu.my / admin123
--
-- Note: BORROWING, BORROWING_DETAIL, EXTENSION_REQUEST, and FINE start empty
--       for clean live testing & member registration.
-- ============================================================================

USE lbbms;

-- 1. USER (1 Default Admin Account so /admin is accessible immediately)
INSERT INTO `USER` (User_ID, Full_Name, Email, Password, Contact_Number, User_Role) VALUES
  (1, 'Library Administrator', 'admin@uthm.edu.my', '$2b$10$gxy5gRTm/T/2xHDeq51K1OtagpZDE8WJ4iSOeEJwKdEcqE7VPJ3x2', '011-23456789', 'Admin');

-- 2. CATEGORY (7 UTHM Courses from Semester Timetable)
INSERT INTO CATEGORY (Category_ID, Category_Name) VALUES
  (1, 'Software Engineering (BIT10103)'),
  (2, 'Discrete Structure (BIT11003)'),
  (3, 'Computer Architecture (BIT20303)'),
  (4, 'Database System (BIT20803)'),
  (5, 'Information Security (BIT21403)'),
  (6, 'Web Development (BIT21503)'),
  (7, 'Peer Mentoring (UQL10401)');

-- 3. BOOK (10 Academic Reference Titles mapped to the 7 Courses)
INSERT INTO BOOK (Book_ID, Category_ID, Title, Author, Publisher, ISBN) VALUES
  (1,  1, 'Software Engineering: A Practitioner''s Approach',                     'Roger S. Pressman & Bruce R. Maxim', 'McGraw-Hill',      '978-1-259-87297-6'),
  (2,  1, 'Software Engineering',                                               'Ian Sommerville',                    'Pearson',          '978-0-133-94303-0'),
  (3,  2, 'Discrete Mathematics and Its Applications',                          'Kenneth H. Rosen',                   'McGraw-Hill',      '978-1-259-67651-2'),
  (4,  3, 'Computer Organization and Architecture: Designing for Performance',  'William Stallings',                  'Pearson',          '978-0-134-99719-3'),
  (5,  3, 'Computer Organization and Design: The Hardware/Software Interface',  'David A. Patterson & John L. Hennessy', 'Morgan Kaufmann', '978-0-128-20109-1'),
  (6,  4, 'Database Systems: Design, Implementation, and Management',           'Carlos Coronel & Steven Morris',     'Cengage Learning', '978-0-357-67303-4'),
  (7,  4, 'Fundamentals of Database Systems',                                   'Ramez Elmasri & Shamkant Navathe',   'Pearson',          '978-0-133-97077-7'),
  (8,  5, 'Principles of Information Security',                                 'Michael E. Whitman & Herbert J. Mattord', 'Cengage Learning', '978-0-357-50643-1'),
  (9,  6, 'Fundamentals of Web Development',                                    'Randy Connolly & Ricardo Hoar',      'Pearson',          '978-0-134-48126-5'),
  (10, 7, 'Peer Mentoring in Higher Education',                                 'Lois J. Zachary & Lory A. Fischler', 'Jossey-Bass',      '978-1-118-06335-4');

-- 4. BOOK_COPY (25 Physical Copies - All Available, 2-3 copies per title)
INSERT INTO BOOK_COPY (Copy_ID, Book_ID, Availability_Status) VALUES
  (1,  1,  'Available'),
  (2,  1,  'Available'),
  (3,  1,  'Available'),
  (4,  2,  'Available'),
  (5,  2,  'Available'),
  (6,  3,  'Available'),
  (7,  3,  'Available'),
  (8,  3,  'Available'),
  (9,  4,  'Available'),
  (10, 4,  'Available'),
  (11, 4,  'Available'),
  (12, 5,  'Available'),
  (13, 5,  'Available'),
  (14, 6,  'Available'),
  (15, 6,  'Available'),
  (16, 6,  'Available'),
  (17, 7,  'Available'),
  (18, 7,  'Available'),
  (19, 8,  'Available'),
  (20, 8,  'Available'),
  (21, 8,  'Available'),
  (22, 9,  'Available'),
  (23, 9,  'Available'),
  (24, 10, 'Available'),
  (25, 10, 'Available');
