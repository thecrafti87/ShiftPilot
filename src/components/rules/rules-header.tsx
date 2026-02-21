"use client";

import { Button } from "@/components/ui/button";
import { Wand2 } from "lucide-react";
import { RuleWizard } from "@/components/rules/rule-wizard";

interface Employee {
  id: string;
  name: string;
}

interface RulesHeaderProps {
  employees: Employee[];
}

export function RulesHeader({ employees }: RulesHeaderProps) {
  return (
    <RuleWizard employees={employees}>
      <Button>
        <Wand2 className="mr-2 h-4 w-4" />
        Regelassistent
      </Button>
    </RuleWizard>
  );
}
