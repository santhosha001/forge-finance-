import {
  Building2, Car, Clapperboard, Coffee, Code2, Dumbbell, Handshake, Laptop, Megaphone,
  PenLine, Plane, ReceiptText, Repeat2, Salad, Shapes, Share2, ShoppingBag, ShoppingCart,
  Sparkles, Target, TrendingUp, UserRound, Users, Video, Wallet,
} from 'lucide-react'

export const iconMap = {
  Building2, Car, Clapperboard, Coffee, Code2, Dumbbell, Handshake, Laptop, Megaphone,
  PenLine, Plane, ReceiptText, Repeat2, Salad, Shapes, Share2, ShoppingBag, ShoppingCart,
  Sparkles, Target, TrendingUp, UserRound, Users, Video, Wallet,
}

export const iconNames = Object.keys(iconMap) as Array<keyof typeof iconMap>

export function getIcon(name: string) {
  return iconMap[name as keyof typeof iconMap] ?? Shapes
}
