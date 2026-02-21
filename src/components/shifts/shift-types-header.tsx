"use client";

import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { ShiftTypeDialog } from "@/components/shifts/shift-type-dialog";

interface Qualification {
  id: string;
  name: string;
}

interface ShiftTypesHeaderProps {
  qualifications: Qualification[];
}

export function ShiftTypesHeader({ qualifications }: ShiftTypesHeaderProps) {
  return (
    <ShiftTypeDialog qualifications={qualifications}>
      <Button>
        <Plus className="mr-2 h-4 w-4" />
        Schichttyp anlegen
      </Button>
    </ShiftTypeDialog>
  );
}

export function ShiftTypesEmptyState({ qualifications }: ShiftTypesHeaderProps) {
  return (
    <ShiftTypeDialog qualifications={qualifications}>
      <Button>
        <Plus className="mr-2 h-4 w-4" />
        Ersten Schichttyp anlegen
      </Button>
    </ShiftTypeDialog>
  );
}
