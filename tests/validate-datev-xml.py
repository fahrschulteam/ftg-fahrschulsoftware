from pathlib import Path
from lxml import etree
root = Path('tests/fixtures/datev-xsd')
document = etree.XMLSchema(etree.parse(str(root/'Document_v060.xsd')))
invoice = etree.XMLSchema(etree.parse(str(root/'Belegverwaltung_online_invoice_v060.xsd')))
for name in ['normal', 'credit', 'zero', 'decimal', 'decimal-credit']:
    invoice.assertValid(etree.parse(f'.sites-runtime/xml-validation/{name}.xml'))
document.assertValid(etree.parse('.sites-runtime/xml-validation/document.xml'))
print('PASS official DATEV v6.0 XSD: document.xml, normal invoice, correction and zero invoice.')

from zipfile import ZipFile
package = Path('.sites-runtime/xml-validation/worker-package.zip')
if package.exists():
    with ZipFile(package) as archive:
        names=set(archive.namelist())
        tree=etree.fromstring(archive.read('document.xml'))
        document.assertValid(tree)
        ns={'d':'http://xml.datev.de/bedi/tps/document/v06.0'}
        expected={'document.xml'}
        for extension in tree.findall('.//d:extension',ns):
            if extension.get('datafile'):
                filename=extension.get('datafile')
                invoice.assertValid(etree.fromstring(archive.read(filename)))
            else:
                filename=extension.get('name')
                assert archive.read(filename).startswith(b'%PDF')
            expected.add(filename)
        assert names==expected, (names,expected)
    print('PASS actual Worker ZIP: all XML against official XSD; exact document references; PDF signatures; no unreferenced files.')
