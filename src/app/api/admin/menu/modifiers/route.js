import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      name,
      businessId,
      dishId = null, // optional for global modifier
      minSelect = 0,
      maxSelect = 1,
      required = false,
      options = [], // [{name, price}]
    } = body;

    if (!name || !businessId) {
      return NextResponse.json({ error: 'Name and businessId are required' }, { status: 400 });
    }

    // Create modifier group with nested options
    const modifierGroup = await prisma.modifierGroup.create({
      data: {
        name,
        businessId,
        dishId,
        minSelect,
        maxSelect,
        required,
        options: {
          create: options.map(opt => ({
            name: opt.name,
            price: opt.price ?? 0,
          })),
        },
      },
      include: {
        options: true,
      },
    });

    return NextResponse.json({ success: true, modifierGroup }, { status: 201 });
  } catch (error) {
    console.error('Create modifierGroup error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
