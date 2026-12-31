"""Offline, read-only preflight for the supplied XLSX template. No network or database access."""
import argparse
from datetime import date
from decimal import Decimal, InvalidOperation
import json
import re
from xml.etree import ElementTree as ET
from zipfile import ZipFile

SHEETS = ('Projects', 'Original Requests', 'Clarifications', 'Agreement Terms', 'Milestones',
          'Scope Changes', 'Notices and Handover', 'Assets and Proof')


def workbook(path):
    with ZipFile(path) as archive:
        if sum(entry.file_size for entry in archive.infolist()) > 64 * 1024 * 1024:
            raise ValueError('Intake exceeds 64 MiB expanded size')

        def xml(name):
            return ET.fromstring(archive.read(name))

        strings = [''.join(s.itertext()) for s in xml('xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in archive.namelist() else []
        paths = {r.get('Id'): r.get('Target') for r in xml('xl/_rels/workbook.xml.rels')}
        result = {}
        for sheet in xml('xl/workbook.xml').find('{*}sheets'):
            key = next(k for k in sheet.attrib if k.endswith('}id'))
            target = paths[sheet.get(key)]
            rows = []
            for row in xml(target.lstrip('/') if target.startswith('/') else 'xl/'+target).find('{*}sheetData'):
                if int(row.get('r')) <= 4:
                    continue  # title, instructions, headers and guidance row
                values = {}
                for c in row:
                    if c.find('{*}f') is not None:
                        raise ValueError('Formula cells require a values-only review copy')
                    value = c.findtext('{*}v', '')
                    if c.get('t') == 's':
                        value = strings[int(value)]
                    elif c.get('t') == 'inlineStr':
                        value = ''.join(c.itertext())
                    if value.strip():
                        values[c.get('r').rstrip('0123456789')] = value
                if values:
                    rows.append(values)
            result[sheet.get('name')] = rows
        return result


def draft(project, request):
    """Map a candidate for manual review. Keep historical metadata outside live actions."""
    if not project.get('A') or project['A'] != request.get('A'):
        raise ValueError('Project key mismatch')
    title, source = project.get('B', ''), request.get('D', '')
    if not title.strip() or len(title)>200 or not source.strip() or len(source.encode('utf-16-le'))//2>12000:
        raise ValueError('Invalid title or source length')
    if request.get('F','').lower() != 'yes' or request.get('G','').lower()!='private use' or not request.get('E'):
        raise ValueError('Check permission, redaction and provenance')
    for value in [project.get('G'), project.get('H'), request.get('B')]:
        if value:
            if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',value):
                raise ValueError('Use ISO date text or leave blank')
            date.fromisoformat(value)
    price = None
    if project.get('I'):
        amount = Decimal(project['I'])
        if project.get('J') not in ('INR','USD','EUR','GBP') or not amount.is_finite() or not 0 <= amount <= 10**10 or amount*100 != int(amount*100):
            raise ValueError('Budget needs a supported currency and minor units')
        price = int(amount*100)
    return {'analyze':{'source':source,'useAI':False},'title':title,
            'historical':{'project':dict(project),'request':dict(request),'priceMinor':price}}


def summary(data):
    projects = data['Projects']
    requests = data['Original Requests']
    eligible = 0
    for project in projects:
        matches = [r for r in requests if r.get('A')==project.get('A')]
        if len(matches)!=1 or sum(p.get('A')==project.get('A') for p in projects)!=1:
            continue
        try:
            draft(project, matches[0])
            eligible += 1
        except (ValueError, InvalidOperation):
            pass
    return {'rows':{name:len(data[name]) for name in SHEETS},
            'brand_values':sum('C' in r for r in data['Brand and Website']),
            'manual_review_candidates':eligible,'unmapped_requests':len(requests)-eligible,
            'projects_requiring_review':len(projects)-eligible,'records_written':0}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path',nargs='?',default='BriefReady_Real_Content_Intake.xlsx')
    try:
        print(json.dumps(summary(workbook(parser.parse_args().path)),indent=2))
    except Exception:
        raise SystemExit('Unable to inspect intake. Check the template, values-only cells and file size.')
