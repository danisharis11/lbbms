export type UserRole = "Admin" | "User"

export interface SessionUser {
  userId: number
  fullName: string
  email: string
  contactNumber: string
  role: UserRole
}

export interface UserDbRow {
  User_ID: number
  Full_Name: string
  Email: string
  Password: string
  Contact_Number: string
  User_Role: UserRole
}
