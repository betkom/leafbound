import { requireChatGPTUser } from "./chatgpt-auth";
import BookApp from "../features/books/book-app";
export const dynamic = "force-dynamic";
export default async function Page() {
  const user = await requireChatGPTUser("/");
  return <BookApp name={user.fullName?.split(" ")[0] || "reader"} />;
}
