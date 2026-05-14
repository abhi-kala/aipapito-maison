import { Card } from "@/components/ui/Card";
import { ApiKeyForm } from "@/components/settings/ApiKeyForm";
import { WorkspacePicker } from "@/components/settings/WorkspacePicker";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Settings</h1>
      <Card>
        <h2 className="mb-3 font-serif text-lg">API key</h2>
        <ApiKeyForm />
      </Card>
      <Card>
        <h2 className="mb-3 font-serif text-lg">Local workspace</h2>
        <WorkspacePicker />
      </Card>
    </div>
  );
}
