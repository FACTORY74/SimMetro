<?php
function world_number($value) {
    return (is_int($value) || is_float($value)) && is_finite((float)$value);
}

function world_cross($a, $b, $c) {
    return ($b->x - $a->x) * ($c->z - $a->z) - ($b->z - $a->z) * ($c->x - $a->x);
}

function world_polygon_valid($nodes, $points) {
    $count = count($nodes);
    $area = 0;
    for ($i = 0; $i < $count; $i++) {
        $a = $points->{$nodes[$i]};
        $b = $points->{$nodes[($i + 1) % $count]};
        if (hypot($a->x - $b->x, $a->z - $b->z) < .1) return false;
        $area += $a->x * $b->z - $b->x * $a->z;
        for ($j = $i + 1; $j < $count; $j++) {
            if ($j === $i + 1 || ($i === 0 && $j === $count - 1)) continue;
            $c = $points->{$nodes[$j]};
            $d = $points->{$nodes[($j + 1) % $count]};
            if (world_cross($a, $b, $c) * world_cross($a, $b, $d) < -1e-8 &&
                world_cross($c, $d, $a) * world_cross($c, $d, $b) < -1e-8) return false;
        }
    }
    return abs($area) > 1;
}

function world_feature_point($p) {
    return is_object($p) && isset($p->x, $p->z) && world_number($p->x) && world_number($p->z) && abs($p->x) <= 500 && abs($p->z) <= 500;
}

function world_feature_intersects($a, $b, $c, $d) {
    $on = function ($p, $q, $r) {
        return abs(world_cross($p, $q, $r)) < 1e-8 && $r->x >= min($p->x, $q->x) - 1e-8 && $r->x <= max($p->x, $q->x) + 1e-8 &&
            $r->z >= min($p->z, $q->z) - 1e-8 && $r->z <= max($p->z, $q->z) + 1e-8;
    };
    return world_cross($a, $b, $c) * world_cross($a, $b, $d) < 0 && world_cross($c, $d, $a) * world_cross($c, $d, $b) < 0 ||
        $on($a, $b, $c) || $on($a, $b, $d) || $on($c, $d, $a) || $on($c, $d, $b);
}

function world_features_valid($features) {
    if (!is_array($features) || count($features) > 1000) return false;
    $ids = [];
    foreach ($features as $feature) {
        if (!is_object($feature) || !isset($feature->id, $feature->kind, $feature->points) ||
            !is_string($feature->id) || isset($ids[$feature->id]) || 
            !is_array($feature->points) || count($feature->points) > 128) return false;
        if (property_exists($feature, 'buildingId') &&
            ($feature->kind !== 'patch-parking' || !is_string($feature->buildingId) || $feature->buildingId === '')) return false;
        $ids[$feature->id] = true;
        $points = $feature->points;
        foreach ($points as $p) if (!world_feature_point($p)) return false;
        $count = count($points);
        $linear = in_array($feature->kind, ['picket-fence', 'tall-fence', 'short-hedge', 'tall-hedge', 'low-wall', 'high-wall'], true);
        if ($linear || $feature->kind === 'flower-bed') {
            if (property_exists($feature, 'edging') && ($feature->kind !== 'flower-bed' || !in_array($feature->edging, ['stone','brick','timber','none'], true))) return false;
            $styles = str_ends_with($feature->kind, 'wall') ? ['brick','sandstone','slate'] :
                (str_ends_with($feature->kind, 'hedge') ? ['clipped','natural','flowering'] : []);
            if ($feature->kind === 'flower-bed') $styles = ['daisies','mixed','lavender','tulips'];
            if (property_exists($feature, 'finish') && !in_array($feature->finish, $styles, true)) return false;
            if (property_exists($feature, 'seed') && (!is_int($feature->seed) || $feature->seed < 0 || $feature->seed > 2147483647)) return false;
            foreach (['objectColour','accentColour'] as $key) {
                if (property_exists($feature, $key) && (!is_string($feature->$key) || !preg_match('/^#[0-9a-f]{6}$/iD', $feature->$key))) return false;
            }
        }
        if ($linear) {
            if ($count < 2 || !isset($feature->segments) || !is_array($feature->segments) || count($feature->segments) !== $count - 1) return false;
            $length = 0;
            foreach ($feature->segments as $i => $segment) {
                $a = $points[$i]; $b = $points[$i + 1];
                $span = hypot($a->x - $b->x, $a->z - $b->z);
                if ($span < .1 || !is_object($segment) || !isset($segment->kind) || !in_array($segment->kind, ['line', 'quadratic'], true)) return false;
                if ($segment->kind === 'quadratic') {
                    if (!isset($segment->control) || !world_feature_point($segment->control)) return false;
                    $length += hypot($a->x - $segment->control->x, $a->z - $segment->control->z) + hypot($b->x - $segment->control->x, $b->z - $segment->control->z);
                } else $length += $span;
            }
            if ($length > 1000) return false;
        } elseif (in_array($feature->kind, ['tarmac-drive', 'flower-bed', 'patch-sand', 'patch-gravel', 'patch-tarmac', 'patch-parking', 'patch-concrete', 'patch-loading', 'patch-oil', 'patch-fairway','patch-green','patch-tee-box','patch-bunker'], true)) {
            if ($count < 3) return false;
            $xs = array_column($points, 'x'); $zs = array_column($points, 'z');
            if (max($xs) - min($xs) > 200 || max($zs) - min($zs) > 200) return false;
            $area = 0;
            for ($i = 0; $i < $count; $i++) {
                $a = $points[$i]; $b = $points[($i + 1) % $count];
                if (hypot($a->x - $b->x, $a->z - $b->z) < .1) return false;
                $c = $points[($i + 2) % $count];
                if (abs(world_cross($a, $b, $c)) < 1e-8 && ($a->x - $b->x) * ($c->x - $b->x) + ($a->z - $b->z) * ($c->z - $b->z) > 0) return false;
                $area += $a->x * $b->z - $b->x * $a->z;
                for ($j = $i + 1; $j < $count; $j++) {
                    if ($j === $i + 1 || ($i === 0 && $j === $count - 1)) continue;
                    if (world_feature_intersects($a, $b, $points[$j], $points[($j + 1) % $count])) return false;
                }
            }
            if (abs($area) <= 1) return false;
        } else return false;
    }
    return true;
}

function world_airfield_valid($airfield) {
    if (!is_object($airfield) || !isset($airfield->elevation, $airfield->magneticVariation, $airfield->surfaces) ||
        !world_number($airfield->elevation) || $airfield->elevation < -100 || $airfield->elevation > 2000 ||
        !world_number($airfield->magneticVariation) || abs($airfield->magneticVariation) > 180 ||
        !is_array($airfield->surfaces) || count($airfield->surfaces) > 200) return false;
    $ids = [];
    foreach ($airfield->surfaces as $surface) {
        if (!is_object($surface) || !isset($surface->id, $surface->name, $surface->kind, $surface->surface, $surface->points) ||
            !is_string($surface->id) || $surface->id === '' || strlen($surface->id) > 100 || isset($ids[$surface->id]) ||
            !is_string($surface->name) || strlen($surface->name) > 80 ||
            !in_array($surface->kind, ['runway', 'taxiway', 'apron'], true) ||
            !in_array($surface->surface, ['asphalt', 'concrete', 'grass'], true) ||
            !is_array($surface->points) || count($surface->points) > 128) return false;
        $ids[$surface->id] = true;
        $count = count($surface->points);
        foreach ($surface->points as $p) if (!world_feature_point($p)) return false;
        if ($surface->kind === 'apron') {
            if ($count < 3) return false;
            $points = new stdClass();
            $nodes = [];
            foreach ($surface->points as $i => $p) { $nodes[] = (string)$i; $points->{(string)$i} = $p; }
            if (!world_polygon_valid($nodes, $points)) return false;
            for ($i = 0; $i < $count; $i++) for ($j = $i + 1; $j < $count; $j++) {
                if ($j === $i + 1 || ($i === 0 && $j === $count - 1)) continue;
                if (world_feature_intersects($surface->points[$i], $surface->points[($i + 1) % $count],
                    $surface->points[$j], $surface->points[($j + 1) % $count])) return false;
            }
        } else {
            if ($count < 2 || !isset($surface->width) || !world_number($surface->width) || $surface->width < 6 || $surface->width > 150) return false;
            if ($surface->kind === 'runway' && ($count !== 2 || !isset($surface->priority) || !world_number($surface->priority) ||
                floor($surface->priority) != $surface->priority || $surface->priority < 0 || $surface->priority > 99 ||
                hypot($surface->points[1]->x - $surface->points[0]->x, $surface->points[1]->z - $surface->points[0]->z) < 120)) return false;
            for ($i = 1; $i < $count; $i++) if (hypot($surface->points[$i]->x - $surface->points[$i - 1]->x,
                $surface->points[$i]->z - $surface->points[$i - 1]->z) < 1) return false;
        }
        $points = $surface->points;
        $pad = $surface->kind === 'taxiway' ? $surface->width / 2 : 0;
        if ($surface->kind === 'runway') {
            [$a, $b] = $points;
            $length = hypot($b->x - $a->x, $b->z - $a->z);
            $x = -($b->z - $a->z) / $length * $surface->width / 2;
            $z = ($b->x - $a->x) / $length * $surface->width / 2;
            $points = [(object)['x'=>$a->x+$x, 'z'=>$a->z+$z], (object)['x'=>$b->x+$x, 'z'=>$b->z+$z],
                (object)['x'=>$b->x-$x, 'z'=>$b->z-$z], (object)['x'=>$a->x-$x, 'z'=>$a->z-$z]];
        }
        foreach ($points as $p) if (abs($p->x) + $pad > 500 || abs($p->z) + $pad > 500) return false;
    }
    return true;
}

function world_quay_bounds($points, $padding = 0) {
    $xs = array_column($points, 'x'); $zs = array_column($points, 'z');
    return [min($xs) - $padding, min($zs) - $padding, max($xs) + $padding, max($zs) + $padding];
}

function world_bounds_touch($a, $b) {
    return $a[0] <= $b[2] && $a[2] >= $b[0] && $a[1] <= $b[3] && $a[3] >= $b[1];
}

function world_quay_contains($point, $points) {
    $inside = false;
    foreach ($points as $i => $a) {
        $b = $points[($i + 1) % count($points)];
        if (abs(world_cross($a, $b, $point)) < 1e-8 &&
            $point->x >= min($a->x, $b->x) && $point->x <= max($a->x, $b->x) &&
            $point->z >= min($a->z, $b->z) && $point->z <= max($a->z, $b->z)) return true;
        if (($a->z > $point->z) !== ($b->z > $point->z) &&
            $point->x < ($b->x - $a->x) * ($point->z - $a->z) / ($b->z - $a->z) + $a->x) $inside = !$inside;
    }
    return $inside;
}

function world_quays_valid($quays, $airfield = null) {
    if (!is_array($quays) || count($quays) > 100) return false;
    $ids = []; $airfield_bounds = [];
    foreach ($airfield->surfaces ?? [] as $surface) {
        $points = $surface->points; $padding = 56;
        if ($surface->kind === 'taxiway') $padding += $surface->width / 2;
        if ($surface->kind === 'runway') {
            [$a, $b] = $points;
            $length = hypot($b->x - $a->x, $b->z - $a->z);
            $x = -($b->z - $a->z) / $length * $surface->width / 2;
            $z = ($b->x - $a->x) / $length * $surface->width / 2;
            $points = [(object)['x'=>$a->x+$x, 'z'=>$a->z+$z], (object)['x'=>$b->x+$x, 'z'=>$b->z+$z],
                (object)['x'=>$b->x-$x, 'z'=>$b->z-$z], (object)['x'=>$a->x-$x, 'z'=>$a->z-$z]];
        }
        $airfield_bounds[] = world_quay_bounds($points, $padding);
    }
    foreach ($quays as $q) {
        if (!is_object($q)) return false;
        $block = ($q->kind ?? null) === 'terrainBlock';
        if (!isset($q->id, $q->name, $q->elevation, $q->points) ||
            !is_string($q->id) || $q->id === '' || strlen($q->id) > 100 || isset($ids[$q->id]) ||
            !is_string($q->name) || strlen($q->name) > 80 ||
            !world_number($q->elevation) ||
            !is_array($q->points) || count($q->points) < 3 || count($q->points) > 64) return false;
        if ($block) {
            if ($q->elevation < 0 || $q->elevation > 1000 || !in_array($q->material ?? null, ['concrete','stonework'], true)) return false;
            foreach (['edgeEffects','waterfront','dredgeWidth','dredgeDepth'] as $field) if (property_exists($q, $field)) return false;
        } elseif (property_exists($q, 'kind') || $q->elevation < .2 || $q->elevation > 100 ||
            !isset($q->dredgeDepth, $q->dredgeWidth) ||
            !world_number($q->dredgeDepth) || $q->dredgeDepth < .5 || $q->dredgeDepth > 30 ||
            !world_number($q->dredgeWidth) || $q->dredgeWidth < 2 || $q->dredgeWidth > 100) return false;
        elseif (property_exists($q, 'edgeEffects')) {
            if (property_exists($q, 'waterfront') || !is_array($q->edgeEffects) || count($q->edgeEffects) !== count($q->points)) return false;
            foreach ($q->edgeEffects as $effect) if (!in_array($effect, ['none', 'blend', 'dredge'], true)) return false;
        } else {
            if (!isset($q->waterfront) || !is_array($q->waterfront) || count($q->waterfront) !== count($q->points)) return false;
            foreach ($q->waterfront as $flag) if (!is_bool($flag)) return false;
        }
        $points = new stdClass(); $nodes = [];
        foreach ($q->points as $i => $p) {
            if (!world_feature_point($p)) return false;
            $nodes[] = (string)$i; $points->{(string)$i} = $p;
        }
        if (!world_polygon_valid($nodes, $points)) return false;
        $count = count($q->points);
        for ($i = 0; $i < $count; $i++) for ($j = $i + 1; $j < $count; $j++) {
            if ($j === $i + 1 || ($i === 0 && $j === $count - 1)) continue;
            if (world_feature_intersects($q->points[$i], $q->points[($i + 1) % $count],
                $q->points[$j], $q->points[($j + 1) % $count])) return false;
        }
        foreach ($airfield_bounds as $bounds) if (world_bounds_touch($bounds, world_quay_bounds($q->points, $block ? 0 : $q->dredgeWidth + 8))) return false;
        $ids[$q->id] = true;
    }
    foreach ($quays as $i => $a) foreach (array_slice($quays, $i + 1) as $b) {
        if (!world_bounds_touch(world_quay_bounds($a->points), world_quay_bounds($b->points))) continue;
        foreach ($a->points as $p) if (world_quay_contains($p, $b->points)) return false;
        foreach ($b->points as $p) if (world_quay_contains($p, $a->points)) return false;
        foreach ($a->points as $k => $p) foreach ($b->points as $l => $r) {
            $q = $a->points[($k + 1) % count($a->points)]; $s = $b->points[($l + 1) % count($b->points)];
            if (world_cross($p, $q, $r) * world_cross($p, $q, $s) < 0 &&
                world_cross($r, $s, $p) * world_cross($r, $s, $q) < 0) return false;
        }
    }
    return true;
}

function world_removed_trees_valid($ids) {
    if (!is_array($ids) || count($ids) > 50000) return false;
    $seen = [];
    foreach ($ids as $id) {
        if (!is_string($id) || !preg_match('/^tree:(0|-?[1-9]\d{0,14}):(0|-?[1-9]\d{0,14})$/D', $id) || isset($seen[$id])) return false;
        $seen[$id] = true;
    }
    return true;
}

function world_terrain_edits_valid($rows, $paint = false) {
    if (!is_array($rows) || count($rows) > 250000) return false;
    $seen = [];
    foreach ($rows as $row) {
        if (!is_array($row) || count($row) !== 3) return false;
        [$x, $z, $cm] = $row;
        if (!is_int($x) || !is_int($z) || !is_int($cm) || abs($x) > 4096 || abs($z) > 4096 ||
            $x % 2 || $z % 2 || ($paint ? ($cm < 8 || $cm > 511 || ($cm & 255) < 8) : (!$cm || abs($cm) > 100000)) || isset($seen["$x,$z"])) return false;
        $seen["$x,$z"] = true;
    }
    return true;
}

function world_person_valid($person) {
    if (!is_object($person)) return false;
    $height = property_exists($person, 'height') ? $person->height : 1.75;
    if (!world_number($height) || $height < .8 || $height > 2.4) return false;
    $gender = property_exists($person, 'gender') ? $person->gender : 'neutral';
    $pose = property_exists($person, 'pose') ? $person->pose : 'walk';
    $distance = property_exists($person, 'walkDistance') ? $person->walkDistance : 6;
    $speed = property_exists($person, 'walkSpeed') ? $person->walkSpeed : 1.05;
    $seat = property_exists($person, 'seatHeight') ? $person->seatHeight : $height * .25;
    if (property_exists($person, 'skinColour') && (!is_string($person->skinColour) ||
        !preg_match('/^#[0-9a-f]{6}$/iD', $person->skinColour))) return false;
    if (property_exists($person, 'footpath') && (!is_string($person->footpath) ||
        !preg_match('/^[A-Za-z0-9_-]{1,100}$/D', $person->footpath))) return false;
    foreach (['headSeed', 'bodySeed', 'legsSeed', 'shoesSeed'] as $key) {
        if (property_exists($person, $key) && (!world_number($person->$key) || $person->$key < 0 ||
            $person->$key > 4294967295 || floor($person->$key) != $person->$key)) return false;
    }
    return in_array($gender, ['neutral', 'female', 'male'], true) && in_array($pose, ['stand', 'walk', 'sit'], true) &&
        world_number($distance) && $distance >= 2 && $distance <= 20 &&
        world_number($speed) && $speed >= .2 && $speed <= 1.8 &&
        world_number($seat) && $seat >= .1 && $seat <= $height * .35;
}

function world_interior_kind($kind) {
    return in_array($kind, ['interior-custom', 'interior-rug', 'interior-bedside-table', 'interior-table-lamp', 'interior-drawers', 'interior-coffee-table', 'interior-tv-stand', 'interior-cooker', 'interior-monitor', 'interior-screen', 'interior-ceiling-light', 'interior-growing-bench', 'interior-supply', 'interior-pallet', 'interior-plant-floor', 'interior-plant-table', 'interior-plant-sill', 'interior-chair', 'interior-desk', 'interior-table', 'interior-sofa', 'interior-shelf', 'interior-toilet', 'interior-sink', 'interior-prep', 'interior-counter', 'interior-reception', 'interior-rack', 'interior-conveyor', 'interior-machine', 'interior-workbench', 'interior-locker', 'interior-gondola', 'interior-chiller', 'interior-checkout', 'interior-security-gates', 'interior-waste-paper-bin', 'interior-display', 'interior-rail', 'interior-mirror', 'interior-lamp', 'interior-bed', 'interior-wardrobe', 'interior-bath', 'interior-fridge'], true);
}

function world_interior_options_valid($record) {
    foreach (['objectColour', 'accentColour', 'foliageColour'] as $key) {
        if (property_exists($record, $key) && (!is_string($record->$key) ||
            !preg_match('/^#[0-9a-f]{6}$/iD', $record->$key))) return false;
    }
    if (property_exists($record, 'foliageColour') && $record->kind !== 'planter') return false;
    if (property_exists($record, 'planting') && ($record->kind !== 'planter' ||
        !in_array($record->planting, ['daisies','lavender','grasses','rosettes'], true))) return false;
    if (property_exists($record, 'planterStyle') && ($record->kind !== 'planter' ||
        !in_array($record->planterStyle, ['timber','terracotta','stone','metal'], true))) return false;
    if (property_exists($record, 'skipColourSeed') && ($record->kind !== 'skip' ||
        !world_number($record->skipColourSeed) || floor($record->skipColourSeed) != $record->skipColourSeed ||
        abs($record->skipColourSeed) > 9007199254740991)) return false;
    if (property_exists($record, 'potSeed') || property_exists($record, 'potColour')) {
        if (!in_array($record->kind, ['interior-plant-floor', 'interior-plant-table', 'interior-plant-sill'], true)) return false;
        if (property_exists($record, 'potSeed') && (!world_number($record->potSeed) ||
            floor($record->potSeed) != $record->potSeed || abs($record->potSeed) > 9007199254740991)) return false;
        if (property_exists($record, 'potColour') && (!is_string($record->potColour) ||
            !preg_match('/^#[0-9a-f]{6}$/iD', $record->potColour))) return false;
    }
    if (property_exists($record, 'removedInterior')) {
        if (!in_array($record->kind, ['house','office','warehouse','factory','garden-shed','garage','greenhouse','industrial-hall','retail','cafe'], true) ||
            !is_array($record->removedInterior) || count($record->removedInterior) > 10000) return false;
        foreach ($record->removedInterior as $id) if (!is_string($id) || !preg_match('/^[a-zA-Z0-9 .|+\-]{1,160}$/D', $id)) return false;
        if (count(array_unique($record->removedInterior)) !== count($record->removedInterior)) return false;
    }
    if (property_exists($record, 'interiorPieces')) {
        if ($record->kind !== 'interior-custom' || !is_array($record->interiorPieces) ||
            count($record->interiorPieces) < 1 || count($record->interiorPieces) > 2000) return false;
        foreach ($record->interiorPieces as $p) {
            if (!is_array($p) || count($p) !== 7) return false;
            foreach ($p as $n) if (!world_number($n)) return false;
            for ($i = 0; $i < 3; $i++) if (abs($p[$i]) > 200) return false;
            for ($i = 3; $i < 6; $i++) if ($p[$i] <= 0 || $p[$i] > 200) return false;
            if (floor($p[6]) != $p[6] || $p[6] < 0 || $p[6] > 0xffffff) return false;
        }
    } elseif ($record->kind === 'interior-custom') return false;
    if (property_exists($record, 'interiorLight')) {
        $light = $record->interiorLight;
        if ($record->kind !== 'interior-custom' || !is_object($light) ||
            !world_number($light->ceiling ?? null) || $light->ceiling <= 0 || $light->ceiling > 200 ||
            !is_bool($light->warm ?? null) || !world_number($light->offsetY ?? null) || abs($light->offsetY) > 200) return false;
    }
    return !property_exists($record, 'interiorElevation') || world_interior_kind($record->kind) &&
        world_number($record->interiorElevation) && abs($record->interiorElevation) <= 200;
}

function world_open_doors_valid($record) {
    if (!property_exists($record, 'openDoors')) return true;
    $doors = $record->openDoors;
    if (!in_array($record->kind, ['house','office','warehouse','factory','greenhouse','industrial-hall','retail','cafe',
        'harbour12','harbour18','harbour24','car-workshop','petrol-station','sewage-treatment','water-pumping-station','waste-disposal'], true) ||
        !is_array($doors) || count($doors) > 256) return false;
    foreach ($doors as $index) {
        if (!is_int($index) || $index < 0 || $index >= 256) return false;
    }
    return count($doors) === count(array_unique($doors));
}

function valid_world($world) {
    if (!is_object($world) || ($world->version ?? null) !== 3 ||
        (property_exists($world, 'roadSimplification') && $world->roadSimplification !== 1) ||
        !isset($world->records, $world->points, $world->ways) ||
        !is_array($world->records) || count($world->records) >= 10000 ||
        !is_object($world->points) || count(get_object_vars($world->points)) > 50000 ||
        !is_array($world->ways) || count($world->ways) > 5000) return false;

    $ids = [];
    foreach ($world->records as $record) {
        if (!is_object($record) || !isset($record->id, $record->kind, $record->x, $record->z, $record->yaw, $record->seed) ||
            !is_string($record->id) || isset($ids[$record->id]) ||
            (!in_array($record->kind, ['iso-container','car-workshop','petrol-station','sewage-treatment','water-pumping-station','waste-disposal', 'person', 'house', 'office', 'warehouse', 'factory', 'garden-shed', 'garage', 'greenhouse', 'industrial-hall', 'retail', 'cafe', 'tree', 'car', 'saloon', 'hatchback', 'sports-car','f40', 'forklift', 'light-truck', '4x4-truck', 'cessna', 'a320','harbour12','harbour18','harbour24', 'bench', 'crate', 'lamppost', 'litter-bin', 'traffic-cone', 'football', 'golf-tee-marker', 'golf-pin', 'golf-flag', 'golf-hole', 'golf-ball', 'golf-bag', 'golf-washer', 'golf-rake', 'postbox', 'road-sign', 'shrub', 'planter', 'picnic-table', 'gazebo', 'pergola', 'van', 'lorry', 'bicycle', 'dumpster', 'pallet', 'barrel', 'skip'], true) &&
                !world_interior_kind($record->kind)) ||
            !world_interior_options_valid($record) || !world_open_doors_valid($record) ||
            (property_exists($record, 'containerSize') && ($record->kind !== 'iso-container' ||
                !in_array($record->containerSize, ['10ft','20ft','40ft','40ft-high'], true))) ||
            (property_exists($record, 'containerColour') && ($record->kind !== 'iso-container' ||
                !in_array($record->containerColour, ['blue','red','green','orange','white','grey','yellow'], true))) ||
            (property_exists($record, 'lightTruckColour') && ($record->kind !== 'light-truck' ||
                !is_string($record->lightTruckColour) || !preg_match('/^#[0-9a-f]{6}$/iD', $record->lightTruckColour))) ||
            (property_exists($record, 'vanColour') && ($record->kind !== 'van' ||
                !is_string($record->vanColour) || !preg_match('/^#[0-9a-f]{6}$/iD', $record->vanColour))) ||
            (property_exists($record, 'name') && (!is_string($record->name) ||
                ($nameLength = preg_match_all('/[\s\S]/u', $record->name)) === false || $nameLength > 80)) ||
            (property_exists($record, 'garageDoors') && ($record->kind !== 'garage' || !is_int($record->garageDoors) ||
                $record->garageDoors < 0 || $record->garageDoors > 7)) ||
            (property_exists($record, 'doorsOpen') && (!in_array($record->kind, ['garden-shed','iso-container'], true) || !is_bool($record->doorsOpen))) ||
            (property_exists($record, 'shed') && ($record->kind !== 'garden-shed' || !is_object($record->shed) ||
                !world_number($record->shed->width ?? null) || $record->shed->width < 1.5 || $record->shed->width > 6 ||
                !world_number($record->shed->length ?? null) || $record->shed->length < 1.2 || $record->shed->length > 10 ||
                !in_array($record->shed->material ?? null, ['light-wood','mid-wood','dark-wood','grey-metal'], true))) ||
            (property_exists($record, 'greenhouse') && ($record->kind !== 'greenhouse' || !is_object($record->greenhouse) ||
                !world_number($record->greenhouse->width ?? null) || $record->greenhouse->width < 2 || $record->greenhouse->width > 48 ||
                !world_number($record->greenhouse->length ?? null) || $record->greenhouse->length < 2 || $record->greenhouse->length > 96 ||
                !world_number($record->greenhouse->height ?? null) || $record->greenhouse->height < 2.3 || $record->greenhouse->height > 12)) ||
            (property_exists($record, 'hall') && ($record->kind !== 'industrial-hall' || !is_object($record->hall) ||
                !world_number($record->hall->width ?? null) || $record->hall->width < 8 || $record->hall->width > 64 ||
                !world_number($record->hall->length ?? null) || $record->hall->length < 8 || $record->hall->length > 96 ||
                !is_int($record->hall->floors ?? null) || $record->hall->floors < 1 || $record->hall->floors > 6)) ||
            !world_number($record->x) || !world_number($record->z) || !world_number($record->yaw) || !world_number($record->seed) ||
            (property_exists($record, 'person') && ($record->kind !== 'person' || !world_person_valid($record->person))) ||
            (property_exists($record, 'treeSpecies') && ($record->kind !== 'tree' ||
                !in_array($record->treeSpecies, ['oak', 'willow', 'conifer', 'birch', 'maple', 'beech', 'poplar', 'cherry', 'scots-pine', 'cypress'], true))) ||
            (property_exists($record, 'treeStyle') && ($record->kind !== 'tree' || $record->treeStyle !== 'landscape')) ||
            (property_exists($record, 'housePlan') && ($record->kind !== 'house' ||
                !in_array($record->housePlan, ['bungalow', 'terrace', 'family', 'garden', 'detached', 'villa'], true))) ||
            (property_exists($record, 'commercialPlan') && !in_array($record->commercialPlan, match ($record->kind) {
                'office' => ['studio', 'suites', 'hub'],
                'cafe' => ['coffee', 'bistro', 'social'],
                'factory' => ['assembly', 'machining', 'packing'],
                'retail' => ['market', 'boutique', 'homewares'],
                'warehouse' => ['pallet-store', 'fulfilment', 'cross-dock'],
                'garden-shed' => ['apex', 'pent', 'offset-apex'],
                'greenhouse' => ['glass', 'brick', 'tunnel', 'span'],
                'industrial-hall' => ['brick-apex', 'brick-flat', 'steel'],
                default => [],
            }, true)) ||
            abs($record->x) >= 1e12 || abs($record->z) >= 1e12) return false;
        $ids[$record->id] = true;
    }
    foreach ($world->points as $id => $point) {
        if (!is_object($point) || !isset($point->id, $point->x, $point->z) || $point->id !== (string)$id ||
            !world_number($point->x) || !world_number($point->z) || abs($point->x) > 500 || abs($point->z) > 500) return false;
    }
    if (property_exists($world, 'features') && !world_features_valid($world->features)) return false;
    if (property_exists($world, 'airfield') && !world_airfield_valid($world->airfield)) return false;
    if (property_exists($world, 'quays') && !world_quays_valid($world->quays, $world->airfield ?? null)) return false;
    if (property_exists($world, 'landUseEdits') && !world_terrain_edits_valid($world->landUseEdits, true)) return false;
    if (property_exists($world, 'terrainEdits') && !world_terrain_edits_valid($world->terrainEdits)) return false;
    if (property_exists($world, 'removedTrees') && !world_removed_trees_valid($world->removedTrees)) return false;
    $ids = [];
    foreach ($world->ways as $way) {
        if (!is_object($way) || !isset($way->id, $way->nodes, $way->segments) || !is_string($way->id) ||
            isset($ids[$way->id]) || !is_array($way->nodes) || count($way->nodes) < 2 || count($way->nodes) > 5000 ||
            !is_array($way->segments) || count($way->segments) !== count($way->nodes) - 1) return false;
        $ids[$way->id] = true;
        foreach ($way->nodes as $index => $id) {
            if (!is_string($id) || !property_exists($world->points, $id)) return false;
            if ($index > 0) {
                $a = $world->points->{$way->nodes[$index - 1]};
                $b = $world->points->{$id};
                if (hypot($a->x - $b->x, $a->z - $b->z) < .05) return false;
            }
        }
        foreach ($way->segments as $segment) {
            if (!is_object($segment) || !isset($segment->kind) ||
                !in_array($segment->roadType ?? ($way->roadType ?? null), ['residential', 'distributor', 'unclassified', 'service', 'track', 'pedestrian', 'footway', 'path', 'steps', 'racetrack', 'race-pit'], true) ||
                !in_array($segment->kind, ['line', 'quadratic'], true) ||
                (($segment->kind === 'quadratic' || property_exists($segment, 'control')) &&
                (!isset($segment->control) || !is_string($segment->control) || !property_exists($world->points, $segment->control)))) return false;
        }
    }
    return true;
}
