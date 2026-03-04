
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  nationalId?: string;
  mobile?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ServiceItem {
  id: string; // Added ID for routing
  name: string;
  description: string;
  tags: string;
  link: string;
}

export interface StatItem {
  value: number;
  label: string;
  suffix?: string;
}

export interface TestimonialItem {
  title: string;
  text: string;
  stars: number;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface TimelineItem {
  title: string;
  text: string;
  stars?: number;
}

export interface PerformanceItem {
  label: string;
  value: number; // 0-100
  displayValue: string;
}

export interface ProductItem {
  id: string;
  name: string;
  price: number;
  description: string;
  features: string[];
  recommended?: boolean;
}

export interface UserProduct {
  id: number;
  type: string;
  amount: string;
  accountNumber?: string;
}

export interface UserDocument {
  id: number;
  type: string;
  fileName: string;
  date: string;
}

export interface UserProfile {
  id?: string;
  fullName: string;
  firstName?: string;
  middleName?: string;
  fatherName?: string;
  lastName?: string;
  nationalId: string;
  mobile: string;
  fileNumber?: string;
  email?: string;
  jobStatus?: string;
  salary?: number;
  joinDate: string;
  serviceType?: string;
  age?: string;
  region?: string;
  city?: string;
  bank?: string;
  products?: UserProduct[];
  documents?: UserDocument[];
}

export interface CustomerRequest {
  id: string;
  type: string;
  date: string;
  status: 'pending' | 'processing' | 'completed' | 'rejected';
  description: string;
}
