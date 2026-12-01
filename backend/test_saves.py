import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient
from backend import app as module
from backend.saves import RecoveryBackupError, autosave, save_path, write_save
from backend.simulation import City
from backend.region import Region


class SaveSlotTests(unittest.TestCase):
    def test_delete_selected_save_preserves_current_city_and_other_files(self):
        with TemporaryDirectory() as folder:
            default = Path(folder) / "city.json"
            city = City()
            region = Region(city)
            write_save(default, {"city": True})
            write_save(save_path(default, "Town"), {"town": True})
            write_save(save_path(default, "autosave-1"), {"auto": True})
            backup = Path(folder) / "Town.recovery-test.backup"
            backup.write_bytes(b"original")
            with patch.object(module, "SAVE_PATH", default), patch.object(module, "city", city), patch.object(module, "region", region):
                client = TestClient(module.app)
                self.assertEqual(client.post("/api/delete-save", json={"name": "../escape"}).status_code, 422)
                self.assertEqual(client.post("/api/delete-save", json={}).status_code, 422)
                self.assertEqual(client.post("/api/delete-save", json={"name": "missing"}).status_code, 404)
                self.assertEqual(client.post("/api/delete-save", json={"name": "Town"}).status_code, 200)
                self.assertFalse(save_path(default, "Town").exists())
                self.assertTrue(default.exists())
                self.assertEqual(backup.read_bytes(), b"original")
                self.assertIs(module.city, city)
                self.assertIs(module.region, region)
                self.assertEqual(client.post("/api/delete-save", json={"name": "autosave-1"}).status_code, 200)
                self.assertEqual(client.post("/api/delete-save", json={"name": "city"}).status_code, 200)
                self.assertEqual(client.get("/api/saves").json()["saves"], [])

    def test_delete_reports_disk_errors(self):
        with TemporaryDirectory() as folder, patch.object(module, "SAVE_PATH", Path(folder) / "city.json"), \
                patch.object(Path, "unlink", side_effect=PermissionError("denied")):
            result = TestClient(module.app).post("/api/delete-save", json={"name": "Town"})
            self.assertEqual(result.status_code, 500)
            self.assertIn("delete", result.json()["detail"].lower())

    def test_names_stay_in_save_directory_and_rotation_is_bounded(self):
        with TemporaryDirectory() as folder:
            default = Path(folder) / "city.json"
            for name in ("../escape", "", "x/y", "..", "a"*49):
                with self.assertRaises(ValueError):
                    save_path(default, name)
            write_save(default, {"manual": True})
            for i in range(5):
                autosave(default, {"generation": i})
            self.assertEqual(len(list(Path(folder).glob("*.json"))), 4)
            self.assertEqual(json.loads(default.read_text()), {"manual": True})
            self.assertEqual(sorted(json.loads(p.read_text())["generation"] for p in Path(folder).glob("autosave-*.json")), [2, 3, 4])
            self.assertFalse(list(Path(folder).glob("*.tmp")))

    def test_named_api_roundtrip_and_invalid_load_preserves_region(self):
        with TemporaryDirectory() as folder:
            city = City()
            region = Region(city)
            with patch.object(module, "SAVE_PATH", Path(folder)/"city.json"), patch.object(module, "city", city), patch.object(module, "region", region):
                client = TestClient(module.app)
                self.assertEqual(client.post("/api/save", json={"name": "water-test"}).status_code, 200)
                listing = client.get("/api/saves").json()
                self.assertEqual(listing["saves"][0]["name"], "water-test")
                self.assertEqual(client.post("/api/save", json={"name": "../escape"}).status_code, 422)
                self.assertEqual(client.post("/api/save", json={"name": "autosave-1"}).status_code, 400)
                self.assertEqual(client.post("/api/load", json={"name": "missing"}).status_code, 404)
                self.assertIs(module.region, region)
                result = client.post("/api/load", json={"name": "water-test"})
                self.assertEqual(result.status_code, 200)
                self.assertEqual(result.json()["loadWarnings"], [])
                self.assertEqual(module.city.water_network.summary["unserved"], 0)
                self.assertEqual(len(module.city.facilities), 1)

    def test_load_recovers_missing_metadata_and_preserves_original(self):
        with TemporaryDirectory() as folder:
            city = City()
            region = Region(city)
            data = region.save_data()
            state = data["cities"][0]["state"]
            for key in ("conditions", "residents", "history", "desirability",
                        "battery_storage", "power_clock", "power_accumulator", "power_history", "rezoning"):
                del state[key]
            del data["focus"]
            original = json.dumps(data).encode()
            path = Path(folder) / "old.json"
            path.write_bytes(original)
            with patch.object(module, "SAVE_PATH", Path(folder) / "city.json"), patch.object(module, "city", city), patch.object(module, "region", region):
                client = TestClient(module.app)
                result = client.post("/api/load", json={"name": "old"})
                self.assertEqual(result.status_code, 200, result.text)
                self.assertEqual(module.city.save_data()["kinds"], state["kinds"])
                self.assertEqual(module.city.save_data()["levels"], state["levels"])
                self.assertTrue(result.json()["loadWarnings"])
                backup = Path(folder) / result.json()["loadBackup"]
                self.assertEqual(backup.read_bytes(), original)
                self.assertEqual(path.read_bytes(), original)
                self.assertEqual(client.post("/api/save", json={"name": "old"}).status_code, 200)
                self.assertEqual(backup.read_bytes(), original)
                self.assertEqual(Region.restore(json.loads(path.read_text(encoding="utf-8"))).city.save_data()["kinds"], state["kinds"])

    def test_recovers_missing_facility_records_from_intact_footprints(self):
        with TemporaryDirectory() as folder:
            city = City()
            region = Region(city)
            data = region.save_data()
            state = data["cities"][0]["state"]
            state.pop("power_installations")
            state["water"].pop("facilities")
            path = Path(folder) / "old.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with patch.object(module, "SAVE_PATH", Path(folder) / "city.json"), patch.object(module, "city", city), patch.object(module, "region", region):
                result = TestClient(module.app).post("/api/load", json={"name": "old"})
                self.assertEqual(result.status_code, 200, result.text)
                self.assertEqual(module.city.save_data()["kinds"], state["kinds"])
                self.assertEqual(module.city.save_data()["power_installations"], city.save_data()["power_installations"])
                self.assertEqual(len(module.city.facilities), len(city.facilities))
                self.assertTrue(any("orientations may differ" in warning for warning in result.json()["loadWarnings"]))

    def test_backup_failure_prevents_recovered_load(self):
        with TemporaryDirectory() as folder:
            city = City()
            region = Region(city)
            data = region.save_data()
            del data["cities"][0]["state"]["history"]
            path = Path(folder) / "old.json"
            original = json.dumps(data).encode()
            path.write_bytes(original)
            with patch.object(module, "SAVE_PATH", Path(folder) / "city.json"), patch.object(module, "city", city), \
                    patch.object(module, "region", region), patch.object(module, "backup_save", side_effect=RecoveryBackupError("disk full")):
                result = TestClient(module.app).post("/api/load", json={"name": "old"})
                self.assertEqual(result.status_code, 500)
                self.assertIn("back up", result.json()["detail"])
                self.assertIs(module.region, region)
                self.assertEqual(path.read_bytes(), original)

    def test_unrecoverable_map_does_not_replace_region_or_modify_save(self):
        with TemporaryDirectory() as folder:
            city = City()
            region = Region(city)
            data = region.save_data()
            data["cities"][0]["state"]["kinds"] = "?"
            path = Path(folder) / "broken.json"
            original = json.dumps(data).encode()
            path.write_bytes(original)
            with patch.object(module, "SAVE_PATH", Path(folder) / "city.json"), patch.object(module, "city", city), patch.object(module, "region", region):
                result = TestClient(module.app).post("/api/load", json={"name": "broken"})
                self.assertEqual(result.status_code, 400)
                self.assertIs(module.region, region)
                self.assertEqual(path.read_bytes(), original)

    def test_water_api_build_validation_and_independent_pipe_deletion(self):
        city = City()
        with patch.object(module, "city", city), patch.object(module, "region", Region(city)):
            client = TestClient(module.app)
            f = next(iter(city.facilities.values()))
            cell = {"x": f.x, "z": f.z}
            before = city.money
            self.assertEqual(client.post("/api/build", json={"tool": "waterworks", "cells": [cell], "rotation": 4}).status_code, 422)
            self.assertEqual(city.money, before)
            result = client.post("/api/build", json={"tool": "remove_pipe", "cells": [cell]})
            self.assertEqual(result.status_code, 200)
            self.assertEqual(city.at(f.x, f.z).kind, "waterworks")
            self.assertEqual(result.json()["state"]["water"]["facilities"][0]["reason"], "No connector pipe")
