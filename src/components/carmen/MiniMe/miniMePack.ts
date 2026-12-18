import { createContext } from "react";
import {
  CLASSIC_MINIME_PACK,
  type MinimePackId,
} from "../../../../supabase/functions/_shared/carmen/minime-packs";

/** The organization's chosen Mini Me pack for every Mini Me under the provider. */
export const MiniMePackContext =
  createContext<MinimePackId>(CLASSIC_MINIME_PACK);
