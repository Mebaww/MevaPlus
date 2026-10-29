"use client";

import { Clock } from "./widgets/clock";
import { Weather } from "./widgets/weather";
import { Lightbulb } from "lucide-react";

export default function SmartBoard() {
  return (
    <div className="fixed h-screen top-0 shadow-md bg-card flex flex-col rounded-2xl items-center justify-center text-center gap-6 px-4">
      <Clock />
      <Weather />
      <div className="text-sm text-muted-foreground flex items-center gap-2 max-w-sm">
        <Lightbulb className="w-4 h-4 text-primary shrink-0" />
        <span>Tip: You can tap on a dish to add notes or options.</span>
      </div>
    </div>
  );
}
