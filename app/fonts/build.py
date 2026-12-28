"""Makes the small font files here from the packages in node_modules: only the weights and widths the design uses, and the rupee sign by itself.
Needs `pip install fonttools brotli`. Run from the repository root."""
from io import BytesIO
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = 'node_modules/@fontsource-variable/'
LIMITS = {'wght': (400, 800), 'wdth': (100, 125)}

def make(source, target, characters=None):
    font = TTFont(SOURCE + source)
    axes = [a.axisTag for a in font['fvar'].axes]
    font = instancer.instantiateVariableFont(font, {k: v for k, v in LIMITS.items() if k in axes})
    if characters:
        options = subset.Options()
        options.notdef_glyph = False  # its outline cannot be cut out of these files
        options.layout_features = ['*']
        plain = BytesIO()
        font.flavor = None
        font.save(plain)
        plain.seek(0)
        font = TTFont(plain)
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=[0x20, *characters])  # the first letter of a file is never shown, so that is the space
        subsetter.subset(font)
    font.flavor = 'woff2'
    font.save('app/fonts/' + target)

make('anek-latin/files/anek-latin-latin-standard-normal.woff2', 'anek-latin.woff2')
make('anek-latin/files/anek-latin-latin-ext-standard-normal.woff2', 'anek-rupee.woff2', [0x20B9])
assert 0x20B9 in TTFont('app/fonts/anek-rupee.woff2').getBestCmap()
