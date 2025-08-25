"use client";

import { TrendingUp } from "lucide-react";
import { Bar, BarChart, XAxis, YAxis, Cell } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export const description = "A mixed bar chart";

export function ChartBarMixed({ chartData, timeRange }) {
  const data = chartData || [];

  return (
    <Card className="bg-card ">
      <CardHeader className={"flex justify-between w-full"}>
        <CardTitle>Popular Dishes</CardTitle>
        <CardDescription>Top-selling dishes</CardDescription>
      </CardHeader>
      <CardContent className={"px-3"}>
        <ChartContainer config={{}}>
          <BarChart
            data={data}
            layout="vertical"
            barSize={25}
            margin={{ top: 5, right: 20, bottom: 5, left: 20 }}
            width={500}
            height={400}
          >
            <YAxis
              dataKey="label"
              type="category"
              tickLine={false}
              tickMargin={5}
              axisLine={false}
            />
            <XAxis dataKey="quantity" type="number" hide />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Bar
              dataKey="quantity"
              layout="vertical"
              radius={10}
              className="shadow-none"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill="var(--chart-1)" />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>

      <CardFooter className="flex-col items-center  text-sm">
        <div className="flex gap-2 leading-none font-medium">
          <p className="text-muted-foreground">Popular dishes ({timeRange}) </p>
        </div>
      </CardFooter>
    </Card>
  );
}
