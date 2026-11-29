"""A labeled synthetic video fixture. This never opens a physical camera."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

target = Path(__file__).resolve().parents[1] / 'artifacts' / 'plate.y4m'
target.parent.mkdir(exist_ok=True)
image = Image.new('RGB', (1280,720), '#53665e')
draw = ImageDraw.Draw(image)
font = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 112)
draw.rectangle((255,260,1025,460), fill='white')
draw.text((640,350), 'ABC1234', font=font, fill='black', anchor='mm')
draw.text((20,20), 'SYNTHETIC VIDEO - AUTOMATED TEST ONLY', fill='white')
image.save(target.with_suffix('.png'))
y, u, v = image.convert('YCbCr').split()
frame = y.tobytes() + u.resize((640,360)).tobytes() + v.resize((640,360)).tobytes()
with target.open('wb') as output:
    output.write(b'YUV4MPEG2 W1280 H720 F10:1 Ip A1:1 C420jpeg\n')
    for _ in range(20):
        output.write(b'FRAME\n')
        output.write(frame)
print('Created synthetic camera fixture:', target)
