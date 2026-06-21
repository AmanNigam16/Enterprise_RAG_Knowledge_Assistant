import type { UIMessage } from "ai";

export function getTextFromUIMessage(message: UIMessage) {
  return message.parts
    .map((part) => {
      if (part.type === "text") return part.text;
      return "";
    })
    .join("")
    .trim();
}

export function getLastUserText(messages: UIMessage[]) {
  const lastUser = [...messages].reverse().find((message) => message.role === "user");
  return lastUser ? getTextFromUIMessage(lastUser) : "";
}
