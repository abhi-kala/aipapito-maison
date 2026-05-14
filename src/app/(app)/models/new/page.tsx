import { ModelDesignerWorkspace } from "@/components/models/ModelDesignerWorkspace";
import { loadDesignerHistory } from "@/actions/designer-chat-history";

export default async function ModelDesignerPage() {
  const sessionKey = "new";
  const initialMessages = await loadDesignerHistory({ sessionKey });
  return <ModelDesignerWorkspace sessionKey={sessionKey} initialMessages={initialMessages} />;
}
