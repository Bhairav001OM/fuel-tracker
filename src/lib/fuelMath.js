export function calculateMileageSessions(entries, tankCapacity = 12) {
  const cap = Number(tankCapacity) > 0 ? Number(tankCapacity) : 1;

  // 1. Strict chronological sort
  // At the same odometer: Empty processes first, partials next, Full last
  const chronological = [...entries].sort((a, b) => {
    const odoDiff = Number(a.odometer) - Number(b.odometer);
    if (odoDiff !== 0) return odoDiff;

    const rank = (e) => (e.is_empty_tank ? 0 : e.is_full_tank ? 2 : 1);
    const rankDiff = rank(a) - rank(b);
    if (rankDiff !== 0) return rankDiff;

    return (
      new Date(a.created_at || a.entry_date) -
      new Date(b.created_at || b.entry_date)
    );
  });

  // 2. Merge entries with the same odometer into a single point (no 0-km sessions)
  const points = [];
  for (const entry of chronological) {
    const odo = Number(entry.odometer);
    const liters = Number(entry.liters) || 0;
    const isEmpty = Boolean(entry.is_empty_tank);
    const isFull = Boolean(entry.is_full_tank);
    const entryDate = entry.entry_date || entry.created_at || null;

    if (points.length > 0 && points[points.length - 1].odometer === odo) {
      const point = points[points.length - 1];
      point.entries.push(entry);
      point.totalLiters += liters;

      if (isEmpty) {
        point.hasEmpty = true;
      } else if (point.hasEmpty) {
        // Fuel poured into the tank at this same odometer AFTER it ran empty
        point.litersAfterEmpty += liters;
      }

      if (isFull) {
        point.hasFull = true;
      }
      point.endDate = entryDate;
    } else {
      points.push({
        odometer: odo,
        entries: [entry],
        hasEmpty: isEmpty,
        hasFull: isFull,
        totalLiters: liters,
        litersAfterEmpty: 0,
        startDate: entryDate,
        endDate: entryDate,
      });
    }
  }

  // 3. Build sessions (Empty to Empty, Empty to Full, Full to Full, Full to Empty)
  // Whichever valid closing reference point arrives first closes the session.
  const sessions = [];
  let activeEmpty = null;
  let activeFull = null;

  for (const point of points) {
    const odo = point.odometer;

    // Case A: An open Full-to-Full session is running
    if (activeFull && odo > activeFull.startOdo) {
      // Full to Empty: tank ran dry before the next Full fill (whichever comes first closes the session)
      if (point.hasEmpty) {
        const distance = odo - activeFull.startOdo;
        // Started with a full tank (cap) + any partial refuels since, all of it was burned
        const fuelUsed = cap + activeFull.fuelAdded;

        if (distance > 0 && fuelUsed > 0) {
          sessions.push({
            id: `full-empty-${activeFull.startOdo}-${odo}`,
            type: 'Full to Empty',
            startOdo: activeFull.startOdo,
            endOdo: odo,
            startDate: activeFull.startDate,
            endDate: point.startDate,
            distance,
            fuelUsed,
            mileage: distance / fuelUsed,
          });
        }

        if (point.hasFull) {
          // Ran dry and was filled to Full at the same odometer -> next session starts as Full to Full
          activeEmpty = null;
          activeFull = {
            startOdo: odo,
            startDate: point.endDate,
            fuelAdded: 0,
          };
        } else {
          // The Empty point also starts the next Empty-based session
          activeFull = null;
          activeEmpty = {
            startOdo: odo,
            startDate: point.startDate,
            startLevel: point.litersAfterEmpty,
            fuelAdded: 0,
          };
        }
        continue;
      }

      if (point.hasFull) {
        const distance = odo - activeFull.startOdo;
        const fuelUsed = activeFull.fuelAdded + point.totalLiters;

        if (distance > 0 && fuelUsed > 0) {
          sessions.push({
            id: `full-full-${activeFull.startOdo}-${odo}`,
            type: 'Full to Full',
            startOdo: activeFull.startOdo,
            endOdo: odo,
            startDate: activeFull.startDate,
            endDate: point.endDate,
            distance,
            fuelUsed,
            mileage: distance / fuelUsed,
          });
        }

        // Start a new Full to Full session from this Full reference point
        activeFull = {
          startOdo: odo,
          startDate: point.endDate,
          fuelAdded: 0,
        };
        activeEmpty = null;
        continue;
      }

      if (point.hasEmpty) {
        // If a second Empty occurs before any Full, close Empty to Empty and switch to Empty tracking
        if (activeEmpty && odo > activeEmpty.startOdo) {
          const distance = odo - activeEmpty.startOdo;
          const fuelUsed = activeEmpty.startLevel + activeEmpty.fuelAdded;

          if (distance > 0 && fuelUsed > 0) {
            sessions.push({
              id: `empty-empty-${activeEmpty.startOdo}-${odo}`,
              type: 'Empty to Empty',
              startOdo: activeEmpty.startOdo,
              endOdo: odo,
              startDate: activeEmpty.startDate,
              endDate: point.startDate,
              distance,
              fuelUsed,
              mileage: distance / fuelUsed,
            });
          }

          activeFull = null;
          activeEmpty = {
            startOdo: odo,
            startDate: point.startDate,
            startLevel: point.litersAfterEmpty,
            fuelAdded: 0,
          };
          continue;
        }

        // First Empty during an open Full session: keep accumulating for Full to Full
        // and track this Empty in case another Empty happens before the next Full
        activeFull.fuelAdded += point.totalLiters;
        activeEmpty = {
          startOdo: odo,
          startDate: point.startDate,
          startLevel: point.litersAfterEmpty,
          fuelAdded: 0,
        };
        continue;
      }

      // Partial refuel in between
      activeFull.fuelAdded += point.totalLiters;
      if (activeEmpty) {
        activeEmpty.fuelAdded += point.totalLiters;
      }
      continue;
    }

    // Case B: An open Empty-started session is running (closes on Empty OR Full, whichever comes first)
    if (activeEmpty && odo > activeEmpty.startOdo) {
      const distance = odo - activeEmpty.startOdo;

      if (point.hasEmpty) {
        // Tank ran dry first -> Empty to Empty
        const fuelUsed = activeEmpty.startLevel + activeEmpty.fuelAdded;

        if (distance > 0 && fuelUsed > 0) {
          sessions.push({
            id: `empty-empty-${activeEmpty.startOdo}-${odo}`,
            type: 'Empty to Empty',
            startOdo: activeEmpty.startOdo,
            endOdo: odo,
            startDate: activeEmpty.startDate,
            endDate: point.startDate,
            distance,
            fuelUsed,
            mileage: distance / fuelUsed,
          });
        }

        // If user also filled to Full at this exact odometer, the next session starts as Full to Full
        if (point.hasFull) {
          activeEmpty = null;
          activeFull = {
            startOdo: odo,
            startDate: point.endDate,
            fuelAdded: 0,
          };
        } else {
          activeEmpty = {
            startOdo: odo,
            startDate: point.startDate,
            startLevel: point.litersAfterEmpty,
            fuelAdded: 0,
          };
        }
        continue;
      }

      if (point.hasFull) {
        // User filled to Full before running dry -> Empty to Full
        const fuelUsed =
          activeEmpty.startLevel +
          activeEmpty.fuelAdded +
          point.totalLiters -
          cap;

        if (distance > 0 && fuelUsed > 0) {
          sessions.push({
            id: `empty-full-${activeEmpty.startOdo}-${odo}`,
            type: 'Empty to Full',
            startOdo: activeEmpty.startOdo,
            endOdo: odo,
            startDate: activeEmpty.startDate,
            endDate: point.endDate,
            distance,
            fuelUsed,
            mileage: distance / fuelUsed,
          });
        }

        // The Full fill that closed Empty to Full immediately starts a new Full to Full session
        activeEmpty = null;
        activeFull = {
          startOdo: odo,
          startDate: point.endDate,
          fuelAdded: 0,
        };
        continue;
      }

      // Partial refuel in between
      activeEmpty.fuelAdded += point.totalLiters;
      continue;
    }

    // Case C: No active session yet -> start from the first known reference point
    if (point.hasFull) {
      activeFull = {
        startOdo: odo,
        startDate: point.endDate,
        fuelAdded: 0,
      };
    } else if (point.hasEmpty) {
      activeEmpty = {
        startOdo: odo,
        startDate: point.startDate,
        startLevel: point.litersAfterEmpty,
        fuelAdded: 0,
      };
    }
  }

  return sessions;
}

export function calculateFuelStats(vehicle, entries, liveOdometer = null) {
  const tankCapacity = Number(vehicle.tank_capacity) || 1;
  const initialOdo = Number(vehicle.initial_odometer) || 0;
  const initialFuel = Math.min(
    tankCapacity,
    Math.max(0, Number(vehicle.initial_fuel) || 0)
  );

  const chronological = [...entries].sort((a, b) => {
    const odoDiff = Number(a.odometer) - Number(b.odometer);
    if (odoDiff !== 0) return odoDiff;

    const emptyDiff = (b.is_empty_tank ? 1 : 0) - (a.is_empty_tank ? 1 : 0);
    if (emptyDiff !== 0) return emptyDiff;

    return (
      new Date(a.created_at || a.entry_date) -
      new Date(b.created_at || b.entry_date)
    );
  });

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
  const costPerKm = totalDistance > 0 ? totalSpend / totalDistance : 0;

  // Completed mileage sessions (Empty to Empty, Empty to Full, Full to Full, Full to Empty)
  const sessions = calculateMileageSessions(chronological, tankCapacity);

  // Overall mileage: weighted average across all completed sessions (immune to initial_odometer gaps),
  // with fallback to cumulative calculation if no session is completed yet.
  let overallMileage = 0;
  if (sessions.length > 0) {
    const sessionDist = sessions.reduce((sum, s) => sum + s.distance, 0);
    const sessionFuel = sessions.reduce((sum, s) => sum + s.fuelUsed, 0);
    overallMileage = sessionFuel > 0 ? sessionDist / sessionFuel : 0;
  } else if (totalDistance > 0) {
    const fuelBeforeLatest = chronological
      .filter((e) => Number(e.odometer) < latestOdo)
      .reduce((sum, e) => sum + Number(e.liters), 0);
    const fallbackFuel = initialFuel + fuelBeforeLatest;

    if (fallbackFuel > 0) {
      overallMileage = totalDistance / fallbackFuel;
    } else if (totalFuel > 0) {
      overallMileage = totalDistance / totalFuel;
    }
  }

  // Last completed session mileage (any of the session types)
  const prevCycleMileage =
    sessions.length > 0 ? sessions[sessions.length - 1].mileage : 0;

  // Current ongoing cycle (since the last known reference point: Empty or Full)
  let lastAnchorIdx = -1;
  for (let i = chronological.length - 1; i >= 0; i--) {
    if (chronological[i].is_empty_tank || chronological[i].is_full_tank) {
      lastAnchorIdx = i;
      break;
    }
  }

  const parsedLiveOdo = liveOdometer ? Number(liveOdometer) : null;
  const currentOdometer =
    parsedLiveOdo && parsedLiveOdo > latestOdo ? parsedLiveOdo : latestOdo;

  let currentCycleMileage = 0;
  if (lastAnchorIdx !== -1) {
    const lastAnchorOdo = Number(chronological[lastAnchorIdx].odometer);
    const currentCycleDist = Math.max(0, currentOdometer - lastAnchorOdo);
    const currentCycleFuel = chronological
      .slice(lastAnchorIdx + 1)
      .reduce((sum, e) => sum + Number(e.liters), 0);

    currentCycleMileage =
      currentCycleFuel > 0 ? currentCycleDist / currentCycleFuel : 0;
  } else {
    currentCycleMileage = overallMileage;
  }

  // Real-Time Tank Fuel & Range Estimator
  const activeMileage =
    prevCycleMileage > 0
      ? prevCycleMileage
      : overallMileage > 0
      ? overallMileage
      : currentCycleMileage;

  let fuelInTank = initialFuel;
  let prevOdo = initialOdo;

  if (lastAnchorIdx !== -1) {
    const anchorEntry = chronological[lastAnchorIdx];
    fuelInTank = anchorEntry.is_empty_tank ? 0 : tankCapacity;
    prevOdo = Number(anchorEntry.odometer);
  }

  const postAnchorEntries = chronological.slice(lastAnchorIdx + 1);
  for (const entry of postAnchorEntries) {
    const entryOdo = Number(entry.odometer);
    const dist = Math.max(0, entryOdo - prevOdo);

    if (activeMileage > 0) {
      fuelInTank = Math.max(0, fuelInTank - dist / activeMileage);
    }

    fuelInTank = Math.min(tankCapacity, fuelInTank + Number(entry.liters));
    prevOdo = entryOdo;
  }

  if (parsedLiveOdo && parsedLiveOdo > prevOdo && activeMileage > 0) {
    const extraDist = parsedLiveOdo - prevOdo;
    fuelInTank = Math.max(0, fuelInTank - extraDist / activeMileage);
  }

  const tankPercent = Math.min(
    100,
    Math.max(0, (fuelInTank / tankCapacity) * 100)
  );
  const estimatedRange = activeMileage > 0 ? fuelInTank * activeMileage : 0;

  return {
    initialOdo,
    latestOdo,
    totalDistance,
    totalFuel,
    totalSpend,
    overallMileage,
    prevCycleMileage,
    currentCycleMileage,
    costPerKm,
    fuelInTank,
    tankPercent,
    estimatedRange,
    sessions,
  };
}