import { UnitType } from './types';

/**
 * Calculate price based on weight/volume
 * @param baseUnitPrice - Price per standard unit (e.g., price per 1 kg)
 * @param unitType - Product unit type ('kg', 'gram', 'liter', 'ml', 'piece')
 * @param weightValue - Weight/volume value entered by user
 * @param weightUnit - Unit of weight entered by user ('kg' or 'gram' for weight products)
 * @param quantity - Quantity for piece-based products
 * @returns Calculated total price
 */
export function calculatePrice(
  baseUnitPrice: number,
  unitType: UnitType,
  weightValue?: number,
  weightUnit?: UnitType,
  quantity?: number
): number {
  // For piece-based products
  if (unitType === 'piece') {
    // Note: For eggs, baseUnitPrice might be for a pack (10 or 20 eggs)
    // This function doesn't have product info, so we assume baseUnitPrice is per piece
    // The caller should handle egg pricing separately if needed
    return baseUnitPrice * (quantity || 1);
  }

  // For weight-based products (kg/gram)
  if (unitType === 'kg' || unitType === 'gram') {
    if (!weightValue || weightValue <= 0) {
      throw new Error('Weight value is required for weight-based products');
    }

    let weightInKg: number;

    if (weightUnit === 'gram') {
      // Convert gram to kg
      weightInKg = weightValue / 1000;
    } else if (weightUnit === 'kg') {
      weightInKg = weightValue;
    } else {
      // If weightUnit not provided, assume it matches unitType
      if (unitType === 'gram') {
        weightInKg = weightValue / 1000;
      } else {
        weightInKg = weightValue;
      }
    }

    return baseUnitPrice * weightInKg;
  }

  // For volume-based products (liter/ml)
  if (unitType === 'liter' || unitType === 'ml') {
    if (!weightValue || weightValue <= 0) {
      throw new Error('Volume value is required for volume-based products');
    }

    let volumeInLiter: number;

    if (weightUnit === 'ml') {
      // Convert ml to liter
      volumeInLiter = weightValue / 1000;
    } else if (weightUnit === 'liter') {
      volumeInLiter = weightValue;
    } else {
      // If weightUnit not provided, assume it matches unitType
      if (unitType === 'ml') {
        volumeInLiter = weightValue / 1000;
      } else {
        volumeInLiter = weightValue;
      }
    }

    return baseUnitPrice * volumeInLiter;
  }

  // Fallback
  return baseUnitPrice;
}

