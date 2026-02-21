"use client";

import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { LogicModuleDialog } from "@/components/logic/logic-module-dialog";

interface LogicModulesHeaderProps {
  emptyState?: boolean;
}

export function LogicModulesHeader({ emptyState = false }: LogicModulesHeaderProps) {
  return (
    <LogicModuleDialog>
      <Button>
        <Plus className="mr-2 h-4 w-4" />
        {emptyState ? "Erstes Logik-Modul anlegen" : "Logik-Modul anlegen"}
      </Button>
    </LogicModuleDialog>
  );
}
