"use client";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useIsDesktop } from "@/hooks/use-media";
import { cn } from "@/lib/utils";

/** Centered dialog on tablet/desktop; full-height bottom sheet on phones. */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  const desktop = useIsDesktop();

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn("gap-5 p-6 sm:max-w-lg", className)}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="-mx-1 max-h-[65vh] min-w-0 overflow-x-hidden overflow-y-auto px-1">{children}</div>
          {footer && <DialogFooter className="-mx-6 -mb-6 bg-transparent px-6 pb-6">{footer}</DialogFooter>}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent className="h-[92dvh] max-h-[92dvh]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-xl font-semibold">{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <DrawerFooter className="border-t pb-safe">{footer}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
}
