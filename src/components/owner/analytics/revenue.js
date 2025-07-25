
import {
  startOfDay, endOfDay,
  startOfWeek,
  startOfMonth, endOfMonth,
  startOfYear, endOfYear,
  differenceInCalendarWeeks
} from "date-fns";
import prisma from "@/lib/prisma"; 

export async function getRevenueData(businessId, timeRange = "30d") {
  const now = new Date(); 

  let start, end;
  switch (timeRange) {
    case "7d":
      // Go back 6 days to include today for a 7-day range
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
      end = endOfDay(new Date());
      break;
    case "30d":
      // Go back 29 days to include today for a 30-day range
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
      end = endOfDay(new Date());
      break;
    case "90d":
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89));
      end = endOfDay(new Date());
      break;
    case "180d":
      // From 6 months ago (start of that month) to end of today
      start = startOfMonth(new Date(now.getFullYear(), now.getMonth() - 5, 1)); // 6 months back: current month - 5 = 6 months total including current
      end = endOfDay(new Date());
      break;
    case "365d":
      // From start of 1 year ago to end of today
      start = startOfYear(new Date(now.getFullYear() - 1, 0, 1));
      end = endOfDay(new Date());
      break;
    default:
      // Default to 30d if timeRange is not recognized
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
      end = endOfDay(new Date());
  }

  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: "completed",
      createdAt: {
        gte: start,
        lte: end,
      },
    },
    select: {
      id: true,
      type: true,
      createdAt: true,
      total: true,
    },
    orderBy: {
        createdAt: 'asc' // Ensure consistent ordering for grouping
    }
  });

  function formatKey(date, currentRange) {
    const d = new Date(date);
    if (currentRange === "7d") {
      return d.toISOString().split("T")[0]; // daily YYYY-MM-DD
    }
    if (currentRange === "30d" || currentRange === "90d") {
    
      const year = d.getFullYear();
      const week = Math.ceil((((d - new Date(year, 0, 1)) / 86400000) + new Date(year, 0, 1).getDay() + 1) / 7);
      return `${year}-W${String(week).padStart(2, '0')}`;
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // monthly YYYY-MM
  }

  const revenueByKey = {};
  for (const order of orders) {
    // Pass the timeRange to formatKey to ensure correct grouping
    const key = formatKey(order.createdAt, timeRange);
    if (!revenueByKey[key]) {
      revenueByKey[key] = { date: key, dineIn: 0, delivery: 0 };
    }
    if (order.type === "dine_in") {
      revenueByKey[key].dineIn += parseFloat(order.total) || 0; // Ensure total is a number
    } else if (order.type === "delivery") {
      revenueByKey[key].delivery += parseFloat(order.total) || 0; // Ensure total is a number
    }
  }

  // Sort keys ascending for the chart
  const sortedData = Object.values(revenueByKey).sort((a, b) => {
    // Handle different date formats for sorting
    if (timeRange === "30d" || timeRange === "90d") {
      // YYYY-WXX format
      const [aYear, aWeek] = a.date.split("-W").map(Number);
      const [bYear, bWeek] = b.date.split("-W").map(Number);
      if (aYear === bYear) return aWeek - bWeek;
      return aYear - bYear;
    } else if (timeRange === "7d") {
      // YYYY-MM-DD format
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    } else {
      // YYYY-MM format
      return new Date(a.date + '-01').getTime() - new Date(b.date + '-01').getTime();
    }
  });

 
  return sortedData;
}