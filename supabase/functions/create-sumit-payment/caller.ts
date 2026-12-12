import { userClient } from "../_shared/supabase-clients.ts";
import { HttpError } from "./http.ts";

/** The signed-in user who called the function; 401 without a valid token. */
export async function authenticateCaller(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    console.error("No authorization header provided");
    throw new HttpError(401, "Unauthorized");
  }

  const {
    data: { user },
    error: userError,
  } = await userClient(authHeader).auth.getUser();
  if (userError || !user) {
    console.error("Error getting user:", userError);
    throw new HttpError(401, "Unauthorized");
  }
  return user;
}
