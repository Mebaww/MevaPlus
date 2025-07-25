"use client"

import { Bar, BarChart, XAxis } from "recharts"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

export const description = "A stacked bar chart with a legend"



const chartConfig = {
  dine_In: {
    label: "dine_In",
    color: "var(--color-primary)",
  },
  Delivery: {
    label: "Delivery",
    color: "var(--color-accent)",
  },
} 

export function ChartTooltipAdvanced({chartData}) {
  return (
    <Card className={'bg-white '}>
      <CardHeader>
        <CardTitle>Tooltip - Advanced</CardTitle>
        <CardDescription>
          Tooltip with custom formatter and total.
        </CardDescription>
      </CardHeader>
      <CardContent className={'px-3'}>
        <ChartContainer config={chartConfig}>
          <BarChart accessibilityLayer data={chartData}>
            <XAxis
              dataKey="week"
              tickLine={false}
              tickMargin={20}
              axisLine={false}
              tickFormatter={(value) => value.replace("Week of ", "")}
            />
            <Bar
              dataKey="dine_In"
              stackId="a"
              barSize={40}
              fill="var(--color-dine_In)"
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="Delivery"
              stackId="a"
              fill="var(--color-Delivery)"
              radius={[4, 4, 0, 0]}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  className="w-[180px]"
                  formatter={(value, name, item, index) => (
                    <>
                      <div
                        className="h-2 w-2 shrink-0 rounded-[2px] bg-(--color-bg)"
                        style={
                          {
                            "--color-bg": `var(--color-${name})`,
                          } 
                        }
                      />
                      {chartConfig[name]?.label ||
                        name}
                      <div className="text-foreground ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums">
                        {value}
                        <span className="text-muted-foreground font-normal">
                          Orders
                        </span>
                      </div>
                      {/* Add this after the last item */}
                      {index === 1 && (
                        <div className="text-foreground mt-1.5 flex basis-full items-center border-t pt-1.5 text-xs font-medium">
                          Total
                          <div className="text-foreground ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums">
                            {item.payload.dine_In + item.payload.Delivery}
                            <span className="text-muted-foreground font-normal">
                              Orders
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                />
              }
              cursor={false}
              defaultIndex={1}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
