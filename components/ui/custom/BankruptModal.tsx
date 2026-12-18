import { socket } from "@/lib/socket";
import { EASE, enter } from "@/lib/types";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "../tooltip";

export default function BankruptButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <motion.button
              {...enter(0.25)}
              whileTap={{ scale: 0.97 }}
              onClick={() => setOpen(true)}
              className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-500 p-2 text-sm font-semibold text-white shadow-md transition hover:bg-orange-600"
            />
          }
        >
          <AlertTriangle size={16} />
        </TooltipTrigger>
        <TooltipContent>Bankrupt</TooltipContent>
      </Tooltip>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-lg border border-border-strong bg-surface-subtle p-5 shadow-2xl"
            >
              <div className="flex items-center gap-2.5 text-orange-400">
                <AlertTriangle size={20} />
                <h3 className="text-base font-bold text-foreground">Declare Bankruptcy?</h3>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                You will forfeit the match, lose all your properties, and be removed from the turn order. This action cannot be undone.
              </p>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-border-strong px-3.5 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setOpen(false);
                    socket.emit("game:bankrupt");
                  }}
                  className="rounded-md bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-600"
                >
                  Confirm Bankrupt
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}