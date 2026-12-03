import "server-only"
import type { ResultSetHeader, RowDataPacket } from "mysql2"
import { db } from "@/dal/db"
import type { UserDbRow, UserRole } from "@/features/auth/types"

type UserRowPacket = UserDbRow & RowDataPacket

export async function findUserByEmail(email: string): Promise<UserDbRow | null> {
  const [rows] = await db.execute<UserRowPacket[]>(
    `SELECT User_ID, Full_Name, Email, Password, Contact_Number, User_Role
       FROM \`USER\`
      WHERE Email = ?
      LIMIT 1`,
    [email.trim().toLowerCase()]
  )
  return rows[0] ?? null
}

export async function findUserById(userId: number): Promise<UserDbRow | null> {
  const [rows] = await db.execute<UserRowPacket[]>(
    `SELECT User_ID, Full_Name, Email, Password, Contact_Number, User_Role
       FROM \`USER\`
      WHERE User_ID = ?
      LIMIT 1`,
    [userId]
  )
  return rows[0] ?? null
}

export async function createUserAccount(params: {
  fullName: string
  email: string
  hashedPassword: string
  contactNumber: string
  role?: UserRole
}): Promise<number> {
  const [result] = await db.execute<ResultSetHeader>(
    `INSERT INTO \`USER\` (Full_Name, Email, Password, Contact_Number, User_Role)
     VALUES (?, ?, ?, ?, ?)`,
    [
      params.fullName,
      params.email.trim().toLowerCase(),
      params.hashedPassword,
      params.contactNumber,
      params.role ?? "User",
    ]
  )
  return result.insertId
}

export async function updateUserProfileRecord(
  userId: number,
  params: { fullName: string; contactNumber: string }
): Promise<void> {
  await db.execute(
    `UPDATE \`USER\`
        SET Full_Name = ?, Contact_Number = ?
      WHERE User_ID = ?`,
    [params.fullName, params.contactNumber, userId]
  )
}

export async function updateUserPasswordHash(
  userId: number,
  hashedPassword: string
): Promise<void> {
  await db.execute(
    `UPDATE \`USER\`
        SET Password = ?
      WHERE User_ID = ?`,
    [hashedPassword, userId]
  )
}
