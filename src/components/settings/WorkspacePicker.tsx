"use client";

import { useLocalWorkspace } from "@/lib/tenant-sdk-next/client";
import { Button } from "@/components/ui/Button";

export function WorkspacePicker() {
  const { state, pickFolder, regrantPermission, resetWorkspace } = useLocalWorkspace();

  if (state.status === "unsupported-browser") {
    return (
      <div className="space-y-2 text-sm">
        <p>This browser does not support the File System Access API.</p>
        <p className="text-ink-300">Use Chrome, Edge, or Brave to enable local-folder saving.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      <p>Local workspace folder: <span className="text-ink-300">{state.status}</span></p>
      <div className="flex gap-2">
        {state.status === "no-folder" && <Button onClick={() => void pickFolder()}>Choose folder</Button>}
        {state.status === "permission-denied" && (
          <Button onClick={() => void regrantPermission()}>Re-grant permission</Button>
        )}
        {state.status === "ready" && (
          <>
            <Button variant="secondary" onClick={() => void pickFolder()}>
              Change folder
            </Button>
            <Button variant="ghost" onClick={() => void resetWorkspace()}>
              Forget folder
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-ink-300">
        Maison writes inside a single folder under the location you pick. Never API keys.
      </p>
    </div>
  );
}
