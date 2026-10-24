import { Award, Camera, Compass, Crown, Eye, Heart, Shield, Star } from "lucide-react";

export function BadgeIcon({ icon, className }: { icon?: string; className?: string }) {
  const icons = { award: Award, camera: Camera, compass: Compass, crown: Crown, eye: Eye, heart: Heart, shield: Shield, star: Star };
  const Icon = icons[icon as keyof typeof icons] ?? Award;
  return <Icon className={className} />;
}