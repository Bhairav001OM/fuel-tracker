export function calculateFuelStats(vehicle, entries, liveOdometer = null) {
  const tankCapacity = Number(vehicle.tank_capacity) || 1;
  const initialOdo = Number(vehicle.initial_odometer) || 0;
  const initialFuel = Number(vehicle.initial_fuel) || 0;

  // Sort oldest to newest so we can simulate fuel burn chronologically
  const chronological = [...entries].sort(
    (a, b) => Number(a.odometer) - Number(b.odometer)
  );

  const latestOdo =
    chronological.length > 0
      ? Number(chronological[chronological.length - 1].odometer)
      : initialOdo;

  const totalDistance = Math.max(0, latestOdo - initialOdo);
  const totalFuel = chronological.reduce((sum, e) => sum + Number(e.liters), 0);
  const totalSpend = chronological.reduce(
    (sum, e) => sum + Number(e.total_spend),
    0
  );

  const overallMileage = totalFuel > 0 ? totalDistance / totalFuel : 0;
  const costPerKm = totalDistance > 0 ? totalSpend / totalDistance : 0;

  // Step-by-step tank simulation
  let fuelInTank = Math.min(tankCapacity, Math.max(0, initialFuel));
  let prevOdo = initialOdo;

  for (const entry of chronological) {
    const currentOdo = Number(entry.odometer);
    const dist = Math.max(0, currentOdo - prevOdo);

    if (overallMileage > 0) {
      fuelInTank = Math.max(0, fuelInTank - dist / overallMileage);
    }

    if (entry.is_empty_tank) {
      fuelInTank = 0;
    } else if (entry.is_full_tank) {
      fuelInTank = tankCapacity;
    } else {
      fuelInTank = Math.min(tankCapacity, fuelInTank + Number(entry.liters));
    }

    prevOdo = currentOdo;
  }

  // Optional live check if user types their current odometer reading
  const parsedLiveOdo = liveOdometer ? Number(liveOdometer) : null;
  if (parsedLiveOdo && parsedLiveOdo > prevOdo && overallMileage > 0) {
    const extraDist = parsedLiveOdo - prevOdo;
    fuelInTank = Math.max(0, fuelInTank - extraDist / overallMileage);
  }

  const tankPercent = Math.min(100, Math.max(0, (fuelInTank / tankCapacity) * 100));
  const estimatedRange = overallMileage > 0 ? fuelInTank * overallMileage : 0;

  return {
    initialOdo,
    latestOdo,
    totalDistance,
    totalFuel,
    totalSpend,
    overallMileage,
    costPerKm,
    fuelInTank,
    tankPercent,
    estimatedRange,
  };
}