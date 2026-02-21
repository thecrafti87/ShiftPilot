"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface LogicModuleDialogProps {
  children: React.ReactNode;
  initialData?: {
    id: string;
    name: string;
    description: string | null;
    conditions: string;
    conditionOperator: string;
    actions: string;
    priority: number;
    isActive: boolean;
  };
}

export function LogicModuleDialog({ children, initialData }: LogicModuleDialogProps) {
  const router = useRouter();
  const isEditing = !!initialData;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(initialData?.name || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [conditionOperator, setConditionOperator] = useState(
    initialData?.conditionOperator || "AND"
  );
  const [priority, setPriority] = useState(initialData?.priority?.toString() || "10");
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        name,
        description: description || null,
        conditionOperator,
        priority: parseInt(priority),
        isActive,
        conditions: initialData?.conditions || "[]",
        actions: initialData?.actions || "[]",
      };

      const url = isEditing ? `/api/logic/${initialData.id}` : "/api/logic";
      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Speichern");
      }

      toast.success(isEditing ? "Logik-Modul aktualisiert" : "Logik-Modul angelegt");
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    if (!isEditing) {
      setName("");
      setDescription("");
      setConditionOperator("AND");
      setPriority("10");
      setIsActive(true);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetForm();
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Logik-Modul bearbeiten" : "Neues Logik-Modul"}
            </DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Ändern Sie die Einstellungen des Logik-Moduls"
                : "Erstellen Sie ein neues Logik-Modul für erweiterte Planungsregeln"}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. Wochenend-Rotation"
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Beschreibung</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optionale Beschreibung des Logik-Moduls"
                rows={2}
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="conditionOperator">Bedingungsverknüpfung</Label>
                <Select
                  value={conditionOperator}
                  onValueChange={setConditionOperator}
                  disabled={loading}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AND">UND (alle müssen erfüllt sein)</SelectItem>
                    <SelectItem value="OR">ODER (eine muss erfüllt sein)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="priority">Priorität</Label>
                <Input
                  id="priority"
                  type="number"
                  min="1"
                  max="100"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  disabled={loading}
                />
                <p className="text-xs text-muted-foreground">
                  Niedrigere Werte = höhere Priorität
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="isActive">Aktiv</Label>
                <p className="text-xs text-muted-foreground">
                  Inaktive Module werden ignoriert
                </p>
              </div>
              <Switch
                id="isActive"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={loading}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Abbrechen
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Speichern" : "Anlegen"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
