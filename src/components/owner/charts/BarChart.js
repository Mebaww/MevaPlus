"use client"

import { TrendingUp } from "lucide-react"
import { Bar, BarChart, XAxis, YAxis, Cell } from "recharts"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

export const description = "A mixed bar chart"

export function ChartBarMixed({ chartData }) {
  // Optional fallback to avoid undefined crash
  const data = chartData || []

  return (
    <Card className="bg-white dark:bg-card">
      <CardHeader className={'flex justify-between w-full'}>
        <CardTitle>Popular Dishes</CardTitle>
        <CardDescription>Top-selling items (last 6 months)</CardDescription>
      </CardHeader>

      <CardContent className={'px-3'}>
        <ChartContainer config={{}}> 
          <BarChart
            data={data}
            layout="vertical"
            
            margin={{ left: 0 }}
            height={400}
          >
            <YAxis
              dataKey="label"
              type="category"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <XAxis dataKey="quantity" type="number" hide />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Bar dataKey="quantity" layout="vertical" radius={10} className="shadow-none">
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill="var(--color-primary)" // same color for all
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>

      <CardFooter className="flex-col items-center  text-sm">
        <div className="flex gap-2 leading-none font-medium">
          <p className="text-primary">Trending up by 5.2% this month </p><TrendingUp className="h-4 w-4 text-primary" />
        </div>
        
      </CardFooter>
    </Card>
  )
}
