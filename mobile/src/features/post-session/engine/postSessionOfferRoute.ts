import type { Href } from "expo-router";
import type { PostSessionDestination } from "../../../hooks/usePostSessionExit";
import type { PostSessionOffer } from "./postSessionOfferEngine";

const OFFER_ROUTES = {
  exam_level: "/exam-level-offer",
  reminder: "/reminder-offer",
  save: "/save-progress",
} as const satisfies Record<PostSessionOffer, string>;

/** Route of an offer, which carries where the learner was heading until the last screen.
 * `series` marks a screen that follows the exam level, which then shows the bar of that series. */
export function buildPostSessionOfferHref(
  offer: PostSessionOffer,
  destination: PostSessionDestination = {},
  series?: "first_lesson"
): Href {
  return { pathname: OFFER_ROUTES[offer], params: { ...destination, ...(series && { series }) } };
}
