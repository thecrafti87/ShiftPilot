"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pencil, MoreHorizontal, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogicModuleDialog } from "@/components/logic/logic-module-dialog";

interface LogicModule {
  id: string;
  name: string;
  description: string | null;
  conditions: string;
  conditionOperator: string;
  actions: string;
  priority: number;
  isActive: boolean;
}

interface LogicModulesTableProps {
  logicModules: LogicModule[];
}

export function LogicModulesTable({ logicModules }: LogicModulesTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Beschreibung</TableHead>
          <TableHead>Verknüpfung</TableHead>
          <TableHead>Priorität</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-[50px]"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {logicModules.map((module) => (
          <TableRow key={module.id}>
            <TableCell>
              <span className="font-medium">{module.name}</span>
            </TableCell>
            <TableCell>
              <span className="text-muted-foreground text-sm">
                {module.description || "-"}
              </span>
            </TableCell>
            <TableCell>
              <Badge variant="outline">
                {module.conditionOperator === "AND" ? "UND" : "ODER"}
              </Badge>
            </TableCell>
            <TableCell>
              <Badge variant="secondary">{module.priority}</Badge>
            </TableCell>
            <TableCell>
              <Badge variant={module.isActive ? "default" : "secondary"}>
                {module.isActive ? "Aktiv" : "Inaktiv"}
              </Badge>
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <LogicModuleDialog initialData={module}>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Bearbeiten
                    </DropdownMenuItem>
                  </LogicModuleDialog>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Löschen
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
