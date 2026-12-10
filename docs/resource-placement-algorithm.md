# Strategic Ambulance and Medical Camp Placement

## Goal

Choose permitted medical camp and ambulance staging sites that reduce unmet care demand across Rajamahendravaram. The planner returns recommendations for an operator to review; it does not move a real unit automatically.

## Inputs

- **Demand zones:** the seven mapped areas, their crowd rating, forecast footfall by time period, and recent incident counts.
- **Receiving hospitals:** coordinates, emergency acceptance/status, capabilities, and current bed availability when confirmed. Unknown capacity stays unknown; it is not treated as available capacity.
- **Candidate sites:** surveyed locations with permission and suitability flags for camps or ambulances. Each site records pedestrian access, road ingress/egress, vehicle turnaround, crowd obstruction risk, hours, water/power/shade for camps, and the source/date of verification.
- **Network travel times:** pedestrian travel time from each camp candidate to each demand zone and hospital; driving time from each ambulance site to each demand zone, camp, and receiving hospital. Use network routes, including bridges, closures, and one-way streets.
- **Resources:** number of staffed camps and ambulances per shift, current positions, and ambulance busy fraction by time period.

Crowd-zone centers and hospital points alone are not candidate sites. The planner must not place a tent or stage an ambulance on a road, ghat, or private property without a verified site record.

## 1. Build demand weights

For demand zone `i`, normalize each input to 0–1 and calculate:

```text
D[i] = (crowdRating[i] / 10)^2
       * (1 + incidentWeight * recentIncidentRate[i])
       * (1 + footfallWeight * forecastFootfall[i])
```

With only the ratings currently in the project, use the first term and set the missing terms to neutral `1`. The square makes a rating of 10 count more than a rating of 7 while keeping the score bounded. Replace the rating-only estimate with incident and attendance data as those become available.

## 2. Identify hospital coverage gaps

For each demand zone, find the fastest **walking** route to an open receiving hospital with usable capacity data. Let that time be `H[i]`. Compute:

```text
hospitalGap[i] = clamp((H[i] - T_near) / (T_far - T_near), 0, 1)
```

`T_near` and `T_far` are operational settings approved by local EMS and hospital partners. A short walk to a suitable hospital gives a small gap score; a long or unavailable route gives a larger score. If hospital status or capacity is unknown, mark the coverage confidence as unknown and flag the zone for review instead of claiming it is served.

## 3. Place medical camps

A candidate camp site is eligible only if it has permission, pedestrian access, space for treatment and queueing, shade/water/power as required, and a workable ambulance resupply or transfer route.

Let the walking coverage of camp `c` for zone `i` be:

```text
walkCover(c, i) = max(0, 1 - walkMinutes(c, i) / T_camp_walk)
```

Combine current camp coverage without double-counting overlap:

```text
campCoverage[i] = 1 - product over existing camps c of (1 - walkCover(c, i))
unmet[i] = D[i] * hospitalGap[i] * (1 - campCoverage[i])
```

For each eligible site `s`, score its marginal benefit:

```text
campGain(s) = sum over zones i of unmet[i] * walkCover(s, i)
```

Choose the site with the highest gain, add its coverage to the plan, and recalculate `unmet`. Repeat until the camp budget is used or the best remaining gain is below the operations-approved minimum. Then run a one-site swap check: replace each selected site with an unused eligible site and keep swaps that improve total weighted coverage.

This directly favors high-crowd zones that lack nearby hospital and camp access, while reducing duplicate camps near already-served areas.

## 4. Place ambulances

An ambulance candidate must have verified vehicle access, safe stopping and turnaround, a clear exit route, and a road route to a receiving hospital within the transfer limit approved by EMS. It must also be near a camp or hospital for coordination and resupply. A camp is not treated as a hospital unless it is explicitly designated and staffed for that role.

For ambulance `a` and demand zone `i`, estimate timely response probability as:

```text
q(a, i) = (1 - busyFraction[a]) * max(0, 1 - driveMinutes(a, i) / T_response)
```

For the selected fleet `S`, estimate the chance that at least one ambulance can respond:

```text
responseCoverage[i] = 1 - product over a in S of (1 - q(a, i))
```

For each eligible next site `s`, calculate the marginal fleet benefit:

```text
ambulanceGain(s) = sum over zones i of D[i]
                   * (responseCoverageAfter(s, i) - responseCoverageBefore(i))
```

Choose the site with the largest gain, subject to the fleet count, station capacity, hospital-transfer, support-distance, and safe-access constraints. Recalculate after every placement so the next ambulance covers an area the existing fleet does not already cover. Use workload-derived busy fractions when dispatch history exists; until then, make the assumption visible in the plan.

## 5. Handle peaks and changing conditions

Run the planner for at least these scenarios:

1. normal road and crowd conditions;
2. peak crowd period;
3. a blocked river crossing or major approach road.

Prefer placements that perform acceptably across scenarios, not a point that is optimal only in the normal case. Recompute when crowd forecasts, incidents, hospital capacity, or road closures change. Do not move an ambulance with an active assignment. Require a meaningful improvement across consecutive updates before suggesting a relocation, to prevent units oscillating between posts.

## Output and operator review

Return one record per proposed unit with:

- candidate site and coordinates;
- facility type and selected demand zones;
- expected weighted coverage added;
- travel time to covered zones, nearest camp, and receiving hospital;
- assumptions and data confidence;
- reasons rejected sites failed eligibility checks;
- the scenario in which the recommendation performs worst.

An operator confirms site permission, current road access, staffing, and hospital acceptance before changing the live resource location. The map should distinguish **recommended** posts from **active** posts until that approval is recorded.

## Project implementation

The project already has crowd zones, hospital resources, Leaflet maps, and OSRM driving routes. The next implementation should add a verified `CandidateSite` collection, a travel-time matrix adapter, and a `server/services/deploymentPlanner.js` service. The service can read the existing crowd/hospital data, calculate camp and ambulance recommendations, and return them to a Control Room review panel. Do not overwrite `Resource.location` until an operator accepts a recommendation.

The current project does not contain surveyed candidate sites or a pedestrian routing matrix, so the algorithm is specified here but no new real-world placement is asserted. The optimizer should use pedestrian-network times for camp access and road-network times for ambulance response and hospital transfer.

## Basis

WHO recommends using an all-hazards risk assessment to inform mass-gathering preparedness and to account for local health-system capacity. EMS location research commonly evaluates coverage, response time, changing demand, travel-time limits, and backup coverage. These principles inform the planner; local EMS and hospital partners must set the thresholds and approve candidate sites.

- [WHO generic all-hazards risk assessment tool for mass gatherings](https://www.who.int/publications/i/item/WHO-2023-Generic-Mass-gatherings-All-Hazards-RAtool-2023-1)
- [Multi-period capacitated EMS location model with travel-time limits and backup service](https://link.springer.com/article/10.1007/s43762-024-00143-z)
- [Ambulance location objectives compared through simulation and optimization](https://www.sciencedirect.com/science/article/pii/S2211692315300060)
