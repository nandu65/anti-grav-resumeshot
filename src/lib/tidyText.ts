// Instant wording clean-up for resume text. It never adds a claim, a number or a result.

const PAST: Record<string, string> = {
  analyzing: "Analyzed", analysing: "Analysed", answering: "Answered", assisting: "Assisted", building: "Built", checking: "Checked",
  collecting: "Collected", conducting: "Conducted", coordinating: "Coordinated", creating: "Created", delivering: "Delivered",
  designing: "Designed", developing: "Developed", documenting: "Documented", editing: "Edited", handling: "Handled", implementing: "Implemented",
  leading: "Led", maintaining: "Maintained", making: "Made", managing: "Managed", monitoring: "Monitored", organising: "Organised",
  organizing: "Organized", overseeing: "Oversaw", performing: "Performed", planning: "Planned", preparing: "Prepared", processing: "Processed",
  producing: "Produced", providing: "Provided", reviewing: "Reviewed", running: "Ran", supervising: "Supervised", supporting: "Supported",
  teaching: "Taught", testing: "Tested", tracking: "Tracked", training: "Trained", updating: "Updated", writing: "Wrote",
};

// Names such as iOS and jQuery keep their small first letter.
const capitalise = (text: string) => (/^[a-z]+[A-Z]/.test(text) ? text : text.charAt(0).toUpperCase() + text.slice(1));
const tidySpaces = (text: string) => text.replace(/[ \t\u00a0]+/g, " ").replace(/ +([,.;:!?])/g, "$1").trim();

/** Same statement, cleaner start: "I was responsible for managing stock" becomes "Managed stock". */
export function tidyBullet(raw: string): string {
  let text = tidySpaces(raw).replace(/^(?:[-•*▪●·]\s*)+/, "");
  // Formatted text starts with a tag; leave its wording alone.
  if (!text || text.startsWith("<")) return text;
  text = text.replace(/^I(?:'ve|\s+have|\s+was|\s+am)?\s+(?=\w)/, "");
  const duty = text.match(/^(?:responsible for|in charge of|tasked with|duties included|worked on|was involved in|involved in)\s+(\w+)\b/i);
  const past = duty && PAST[duty[1].toLowerCase()];
  if (duty && past) text = past + text.slice(duty[0].length);
  text = text.replace(/^helped to /i, "Helped ");
  return capitalise(text);
}

/** Spacing, the first capital and the closing full stop of a paragraph. */
export function tidyParagraph(raw: string): string {
  const text = tidySpaces(raw.replace(/\s*\n\s*/g, " "));
  if (!text || /<[a-z]/i.test(text)) return text;
  return capitalise(/[.!?]$/.test(text) ? text : `${text}.`);
}
