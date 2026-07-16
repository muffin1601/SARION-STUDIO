export interface PropProfile {
  id: string;
  name: string;
  category: "tech" | "furniture" | "personal" | "branding" | "other";
  description: string;
  reusable: boolean;
  createdAt: string;
}
