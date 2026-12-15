import { getPhoneVariations, normalizePhone } from "../phone.ts";
import type { Subscriber, SubscribersMap } from "./subscribers.ts";

/** The subscriber found under each of the phone's variations, in variation order. */
export function* subscriberCandidates(
  phone: string,
  subscribersMap: SubscribersMap,
): Generator<Subscriber> {
  for (const variation of getPhoneVariations(phone)) {
    const subscriber = subscribersMap.get(normalizePhone(variation));
    if (subscriber) {
      yield subscriber;
    }
  }
}
