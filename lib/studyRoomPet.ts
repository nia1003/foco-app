import { PETS, type Pet } from '@/constants/pets';

export function resolvePetSlug(petName: string | null | undefined): string {
  const raw = (petName ?? 'chick').toLowerCase().trim();
  const found = PETS.find(
    (p) => p.id === raw || p.name.toLowerCase() === raw,
  );
  return found?.id ?? 'chick';
}

export function getPetDefForSlug(slug: string | null | undefined): Pet {
  const id = slug?.trim() || 'chick';
  return PETS.find((p) => p.id === id) ?? PETS[0];
}

export function formatPetLabel(pet: Pet): string {
  return pet.id.charAt(0).toUpperCase() + pet.id.slice(1);
}
