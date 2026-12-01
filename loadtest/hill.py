"""Generate overlapping timed groups from the existing route sampler."""
import sys
import xml.etree.ElementTree as ET
from copy import deepcopy
from pathlib import Path

source, output = map(Path, sys.argv[1:3])
peak, step = map(int, sys.argv[3:5])
if peak < 1 or step < 1:
    sys.exit("USERS и STEP должны быть положительными")

plan = ET.parse(source)
groups = plan.find("./hashTree/hashTree")
template, samplers = list(groups)
groups.remove(template)
groups.remove(samplers)
csv_file = samplers.find(".//CSVDataSet/stringProp[@name='filename']")
csv_file.text = str((source.parent / csv_file.text).resolve())

levels = min(5, peak)
for index in range(levels):
    group = deepcopy(template)
    group.set("testname", f"Группа {index + 1}")
    group.find("*[@name='ThreadGroup.num_threads']").text = str(
        peak * (index + 1) // levels - peak * index // levels
    )
    group.find("*[@name='ThreadGroup.ramp_time']").text = "0"
    group.find(".//*[@name='LoopController.loops']").text = "-1"
    ET.SubElement(group, "boolProp", name="ThreadGroup.scheduler").text = "true"
    ET.SubElement(group, "stringProp", name="ThreadGroup.delay").text = str(index * step)
    duration = (2 * (levels - index) - 1) * step
    ET.SubElement(group, "stringProp", name="ThreadGroup.duration").text = str(duration)
    groups.extend([group, deepcopy(samplers)])

plan.write(output, encoding="utf-8", xml_declaration=True)
