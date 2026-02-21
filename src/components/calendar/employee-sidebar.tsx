"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GripVertical } from "lucide-react";

interface Employee {
  id: string;
  name: string;
  color: string;
}

interface EmployeeSidebarProps {
  employees: Employee[];
}

export function EmployeeSidebar({ employees }: EmployeeSidebarProps) {
  const handleDragStart = (e: React.DragEvent, employee: Employee) => {
    e.dataTransfer.setData("application/json", JSON.stringify(employee));
    e.dataTransfer.effectAllowed = "copy";
  };

  return (
    <Card className="h-fit sticky top-4">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Mitarbeiter</CardTitle>
        <p className="text-xs text-muted-foreground">
          Ziehen Sie einen Mitarbeiter in den Kalender
        </p>
      </CardHeader>
      <CardContent className="p-2">
        <ScrollArea className="h-[400px]">
          <div className="space-y-1 pr-2">
            {employees.map((employee) => (
              <div
                key={employee.id}
                draggable
                onDragStart={(e) => handleDragStart(e, employee)}
                className="flex items-center gap-2 p-2 rounded-md border bg-card hover:bg-accent cursor-grab active:cursor-grabbing transition-colors"
              >
                <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: employee.color }}
                />
                <span className="text-sm truncate">{employee.name}</span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
