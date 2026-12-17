import { route } from "@/lib/http";
import { AppError } from "@/lib/services/common";
import { verify } from "@/lib/services/views";

// Public "Verify a payment": status read from the vendor's node at the moment of the check.
export const GET = route(async (req: Request) => {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (!q.trim()) throw new AppError("Enter an order number");
  return verify(q);
});
