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
  dineIn: {
    label: "Dine-In",
    color: "var(--chart-1)",
  },
  delivery: {
    label: "Delivery",
    color: "var(--color-secondary)",
  },
}


export function ChartTooltipAdvanced({ chartData, timeRange }) {
  return (
    <Card className="bg-card">
      <CardHeader>
        <CardTitle>Orders by Type ({timeRange})</CardTitle>
        <CardDescription>Stacked chart of dine-in and delivery orders.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <ChartContainer config={chartConfig}>
          <BarChart accessibilityLayer data={chartData}>
            <XAxis
              dataKey="label" // use preformatted label
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              height={40}
            />
            <Bar
              dataKey="dineIn"
              stackId="a"
              barSize={40}
              fill="var(--chart-1)"
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="delivery"
              stackId="a"
              fill="var(--color-secondary)"
              radius={[4, 4, 0, 0]}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  className="w-[180px] flex wrap-anywhere"
                  formatter={(value, name, item, index) => (
                    <>
                      <div
                        className="h-2 w-2 shrink-0 rounded-[2px]"
                        style={{
                          backgroundColor: chartConfig[name]?.color,
                        }}
                      />
                      {chartConfig[name]?.label || name}
                      <div className="text-foreground ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums">
                        {value}
                        <span className="text-muted-foreground dark:text-white font-normal">
                          Orders
                        </span>
                      </div>
                      {index === 1 && (
                        <div className="text-foreground mt-1.5 flex basis-full items-center border-t pt-1.5 text-xs font-medium">
                          Total
                          <div className="text-foreground ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums">
                            {item.payload.dineIn + item.payload.delivery}
                            <span className="text-muted-foreground dark:text-white font-normal">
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
              defaultIndex={chartData.length - 1}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
