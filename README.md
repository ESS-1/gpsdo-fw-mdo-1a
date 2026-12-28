## Firmware for Micro-DO GPSDO

This is a firmware for the Micro-DO GPSDO.

### Usage

Power on the device with the GPS antenna connected. Wait for the PPB value to approach zero; this can take quite a while. When it stabilizes near zero, the GPSDO is considered locked (padlock icon), and it automatically applies the current PWM value to the settings.

This PWM value will then be used on the next boot as a startup value.

The current PWM value can also be manually applied to the settings by going to the `PWM` menu and pressing the encoder twice (a message will be shown after the first press).

### Menu system

This firmware has a 2 level menu system. Moving from one menu item to another is done by turning the rotary encoder, and entering a given menu (when applicable) is done by pressing the encoder.

Here is the menu tree:
- `Main Screen`: displays the number of detected satellites, the PPB value and the current time read from GPS frame
- `Date Screen`: displays the number of detected satellites, the PPB value and the current date read from GPS frame
- `Date-time Screen`: displays the number of detected satellites, the PPB value and the current time or date (changes every 5 seconds)
- `Trend Menu`: displays the number of detected satellites, the current PPB value and a graphical representation of the PPB trend over time
  - `Trend Main Screen`: same as above, press the encoder to enter navigation mode (scroll trend data over time by rotating the encoder)
  - `Auto vertical scale`: press to set the auto-vertical-scale status (when set to `ON`, vertical scale will be automatically adjusted to match the displayed trend values)
  - `Auto horizontal scale`: press to set the auto-horizontal-scale status (when set to `ON`, horizontal scale will be automatically adjusted to show available data)
  - `Vertical scale`: shows the current vertical scale (value of the max PPB in the graph), if auto-vertical-scale is off, press the encoder to set the vertical scale value
  - `Horizontal scale`: shows the current horizontal scale (number of seconds represented by a point in the trend graph), if auto-horizontal-scale is off, press the encoder to set the horizontal scale value
  - `Exit`: press to exit the Trend sub-menu
- `PPB Menu`: displays current PPB value
  - `Mean value`: the mean PPB value (running average over 128 seconds)
  - `Instant value`: last calculated PPB value
  - `Frequency`: the measured current MCU frequency (based on the number of ticks counted between two GPS PPS pulses; it should be around 72 000 000 for 72 MHz)
  - `Error`: the last measured frequency error (in Hz)
  - `Correction`: the last correction applied to PWM value
  - `PWM`: the current PWM value
  - `OCXO model`: press to set the OCXO model installed on your GPSDO to ISOTEMP or OX256B (this will adjust warmup time and default PWM value)
  - `Warm-up duration`: press to set the warmup duration in seconds (time to wait after boot to let the OCXO warm up before starting PWM correction)
  - `Algorithm selection`: press to select the algorithm used to adjust PWM value; there are 4 available algorithms:
      - `Eric-H`: Based on ppm value rather than frequency error (uses 128s rolling average rather than instant values)
      - `Eric-H+` (default): Eric-H algorithm modified for control loop overshoot suppression
      - `Dankar`: Original code from Dankar using square value of instant frequency error as PWM correction
      - `Fredzo`: Same logic as Dankar's, but with faster correction when the frequency error is >= 2
  - `Correction factor`: press to adjust the responsiveness of the correction algorithm:
      - For `Eric-H` and `Eric-H+` algorithms, the default correction factor is 300, increasing it will slow down the PWM adjustment
      - For `Dankar` and `Fredzo` algorithms, the default correction factor is 10; a value below 10 will slow down PWM adjustment, and a value above 10 will speed it up
  - `Millis`: the gap in milliseconds between GPS PPS reference and MCU calculated PPS (should be 0)
  - `PWM auto store`: press to set the PWM auto-store status (when set to `ON`, PWM value will be applied to the settings the first time PPB mean value reaches 0)
  - `PPS auto resync`: press to set the PPS auto-sync status (when set to `ON`, the MCU-controlled PPS output will automatically be resynchronized to the GPS PPS output the first time the mean PPB value reaches 0)
  - `PPB Lock Threshold`: press to set the PPB threshold value above which GPSDO is considered locked
  - `Exit`: press to exit the PPB sub-menu
- `PWM Screen`: the current PWM value, press the encoder twice to apply this value to the settings
- `GPS Menu`: displays the number of detected satellites and the current GPS time
  - `Time`: the current GPS time
  - `Latitude`: the GPS detected latitude (format: ddmm(.)mmmm)
  - `Longitude`: the GPS detected longitude (format: ddmm(.)mmmm)
  - `Latitude decimal`: the GPS detected latitude in decimal format
  - `Longitude decimal`: the GPS detected longitude in decimal format
  - `Locator`: the IARU Locator for the current GPS position
  - `Altitude`: the GPS detected altitude (in meters)
  - `Geoid`: the Geoid-to-ellipsoid separation (in meters)
  - `Sat. #`: the number of satellites
  - `HDOP`: the current Horizontal Dilution Of Precision value
  - `GPS BR`: sets the GPS UART communication baud rate. For ATGM336H, u-blox NEO-6/7/8, NEO-M9N, and Allystar modules, the firmware also sends a model-specific command to change the module's baud rate. Changing the CR2032 backup battery will reset the GPS module, reverting it to the default 9600 baud rate and breaking communication with the STM32 (see [Troubleshooting section](#no-time-on-the-display)).
  - `GPS Err`: the total counts of invalid GPS frames and FIFO buffer overflows, in the following format: &lt;Invalid GPS Frames&gt;/&lt;GPS FIFO Overflows&gt;/&lt;PC Comm. Port FIFO Overflows&gt;
  - `Time Zone offset`: sets the number of hours (-14/+14) to shift the displayed time from UTC to match local time
  - `Date Format`: sets the date format (either `dd/mm/yy` (default value), `mm/dd/yy`, `yy/mm/dd`, `dd.mm.yy` or `yy-mm-dd`)
  - `Model`: displays the detected GPS module model, press to manually set the GPS module model
  - `Frame`: displays the first characters of the last frame received from the GPS module
  - `Exit`: press to exit the GPS sub-menu
- `Uptime Screen`: displays the number of seconds elapsed since the last boot
- `GGA Frames Screen`: the number of GGA frames received from the GPS module since last boot
- `Contrast Screen`: press the encoder to change the contrast value by turning the rotary encoder; press again to exit (when editing the contrast value, `?` is displayed after it)
- `PPS Menu`: This menu is dedicated to the [MCU controlled PPS output](#mcu-controlled-pps-output); it shows the number of times the MCU PPS Output has been synced (top left) and the shift with GPS PPS output in clock cycles (bottom)
  - `Shift`: the shift between MCU PPS output and GPS PPS output in clock cycles
  - `Shift milliseconds`: the shift between MCU PPS output and GPS PPS output in milliseconds
  - `Sync Count`: the number of times the MCU PPS output has been re-synced to the GPS PPS output
  - `Sync.`: press to set the synchronization activation status (when set to `ON` the MCU PPS Output will be resynced if it deviates from the GPS PPS output of more than `threshold` clock cycles during more than `delay` seconds)
  - `Delay`: press to set the MCU PPS output synchronization delay (in seconds)
  - `Threshold`: press to set the MCU PPS output synchronization threshold (in clock cycles)
  - `Force Sync`: press to force the MCU-controlled PPS output to be synchronized with the GPS PPS output
  - `Exit`: press to exit the PPS sub-menu
- `Save Settings`: press the encoder twice to store the current settings permanently in flash memory. This menu item is available only in the `NoAutoSave` firmware variant.
- `Version Screen`: shows the current firmware version

#### Main screen
![Main Screen](./doc/main-screen.jpg)
The top-left corner of the `Main Screen` contains an indicator for PPS pulses. Next to it is the current number of satellites used by the GPS module. To its right is the current measured PPB error.
Bottom line is the current UTC time from GPS module.

#### Trend screen
![Trend Screen](./doc/trend-screen.jpg)
The top-left corner of the `Trend Screen` contains an indicator for PPS pulses (using default characters from the LCD driver; custom characters are used for the graphical trend display).
Next to that is the current number of satellites used by the GPS module. To the right of that is the current measured PPB error.
Bottom line is a graphical representation of the PPB trend over time.

Trend menu gives access to trend navigation, and scale settings:
![Trend Menu](./doc/trend-menu.png)

#### Boot Screen
After boot, the GPSDO with `AutoSave` firmware will automatically display the last-used screen from `Main Screen`, `Date Screen`, `Date Time Screen`, or `Trend Screen`.
The `NoAutoSave` firmware always starts with the `Main Screen`.

#### GPSDO Lock
The GPSDO is considered locked when the mean PPB value (running average over 128 seconds) exceeds the `PPB Lock Threshold` setting in the `PPB` menu.

The GPSDO locked status can be monitored with the padlock icon on the main screen:
![GPSDO Lock](./doc/gpsdo-lock.png)

#### PPB Menu
![PPB Menu](./doc/ppb-menu.png)

#### GPS Menu
![GPS Menu](./doc/gps-menu.png)


### Flashing the firmware

To flash this alternative firmware in your GPSDO, you will need:
- A [ST-Link V2 dongle](./doc/st-link-v2.png)
- The [STM32CubeProgrammer software](https://www.st.com/en/development-tools/stm32cubeprog.html).

First, open the device to access the Bluepill board inside.

To do so, you only need to remove the 4 screws at the top left and right sides of the front and back panels of your GPSDO:
![Open Case](./doc/open-case.jpg)

You now have access to the Bluepill board. You can connect to its programming interface using test clips, or bend the four pins upward to attach Dupont wires:
![Bend pins](./doc/st-link-connection.jpg)

You can now launch the [STM32CubeProgrammer software](https://www.st.com/en/development-tools/stm32cubeprog.html), click `Connect`, then click `Open File`. Select the firmware `.bin` file downloaded from the [Releases section](./../../releases), then click `Download` in STM32CubeProgrammer:
![STM32CubeProgrammer](./doc/stm32-cube-programmer.png)

For video instructions, you can check [Tony Albus's BH3SAP GPSDO review at 7'20''](https://www.youtube.com/watch?v=FxD5QzaOiZ4&t=440s): 
[![Tony Albus's BH3SAP GPSDO review](https://img.youtube.com/vi/FxD5QzaOiZ4/0.jpg)](https://www.youtube.com/watch?v=FxD5QzaOiZ4&t=440s)

### Troubleshooting

#### No time on the display
If the current time is not displayed on the main screen, it most likely is because the UART communication between the bluepill board and the GPS module is broken.

To fix that, go to the GPS menu and set the baud rate to the default value of 9600.

If you have removed or replaced the CR2032 backup battery, the GPS module will lose its configuration and revert to the default 9600 baud rate.

#### Flickering screen / impossible to get the GPSDO to lock
Later versions of the GPSDO come with a different OCXO from the original ISOTEMP model. This new OCXO, a Bowei OX256B-T-LU-V-10M, has a weaker output signal than the ISOTEMP. This weaker signal is not strong enough to drive the Bluepill OSCin input through the onboard quartz as the ISOTEMP does.

The good news is that it should not need to do so if the GPSDO is wired correctly.

So far, all GPSDO units produced have been reported to have an incorrect connection beneath the Bluepill board, sending the OCXO output to pin 6 (OSCout) rather than pin 5 (OSCin). This can easily be fixed by resoldering the red wire to the other pin of the quartz (on the C13 side), as shown below.

Wrong pin:
![GPS Passthrough](./doc/gpsdo-wrong-pin.jpg)


Fix:
![GPS Passthrough](./doc/gpsdo-fix-pin.jpg)

This incorrect wiring does not seem to affect GPSDOs with an ISOTEMP OCXO installed, which might explain why it was not detected during design.

### Hardware Extensions

#### MCU controlled PPS Output
An MCU-controlled PPS output has been added on pin PB1. It outputs a 100 ms pulse every second, based on the Bluepill board's clock.
This output, compared to the PPS output of the original design, is available after boot, even if the GPS module is not yet locked or if the GPS antenna is not connected.

If `Sync` mode is on, the MCU-controlled PPS output will be synchronized to the GPS PPS output as soon as the GPS module gets a fix. The deviation between the two PPS outputs will then be monitored, and the MCU-controlled PPS output will be resynchronized if it deviates by more than `threshold` clock cycles for longer than `delay` seconds.

If `PPS auto resync` is set to `ON` in the `PPB` menu, the MCU-controlled PPS output will also be automatically resynchronized to the GPS PPS output the first time the mean PPB value reaches 0.

The dedicated `PPS` menu allows monitoring the deviation between the MCU controlled PPS output and the GPS PPS output and setting the synchronization parameters:
  - The `Shift` entry shows the shift between MCU PPS output and GPS PPS output in clock cycles
  - The `Shift milliseconds` entry shows the shift between MCU PPS output and GPS PPS output in milliseconds
  - The `Sync Count` entry shows the number of times the MCU PPS output has been re-synced to the GPS PPS output
  - The `Sync.` entry sets the synchronization activation status (when set to `ON` the MCU PPS Output will be resynced if it deviates from the GPS PPS output of more than `threshold` clock cycles during more than `delay` seconds)
  - The `Delay` entry sets the MCU PPS output synchronization delay (in seconds)
  - The `Threshold` entry sets the MCU PPS output synchronization threshold (in clock cycles)
  - The `Force Sync` entry can be used to force the MCU-controlled PPS output to be synchronized with the GPS PPS output

![PPS Out](./doc/pps-output.jpg)

#### GPS UART Passthrough

A GPS UART passthrough has been added on UART2: pins PA2 (TX) and PA3 (RX) can be used to communicate with the GPS module. This is bidirectional, so a computer can communicate with the GPS or configure it using the manufacturer's software.

![GPS Passthrough](./doc/gps-passthrough.jpg)

You can route these two pins and ground to an external header on the back of the device, then plug in a serial-to-USB converter when needed.

#### GPS Lock and GPSDO Lock Outputs

Pins `PA0` and `PA1` can be used to drive LEDs showing GPS Lock and GPSDO Lock status.

`PA0` will be pulled low as soon as the GPS module is locked and `PA1` will be pulled low when PPB mean value goes above the set threshold.

![GPS Lock and GPSDO Lock outputs](./doc/gps-gpsdo-lock-output.png)

### Theory of operation

Most of this is based on reverse-engineering the circuit and determining which pins certain components are connected to. The device is based on a [Bluepill board](https://os.mbed.com/users/hudakz/code/STM32F103C8T6_Hello/) with an STM32F103C8T6 MCU. The oscillator is an Isotemp [143-141 OCXO](./doc/OCXO-143-Series.pdf), which can be trimmed with a DC voltage. Its output is buffered by an OPA692 and has a 51-ohm output resistor. The GPS module varies by model: some devices have an [ATGM336H](./doc/2501061039_ZHONGKEWEI-ATGM336H-5N31_C90770.pdf), while others have a u-blox Neo-6M (perhaps not authentic). Both communicate with the Bluepill through UART3 using the [NMEA protocol](./doc/NMEA_Reference_Manual-Rev2.1-Dec07.pdf). The GPS 1PPS output is a CMOS signal, so connecting a 50-ohm load to it is not recommended.

* The OCXO is connected to the OSC_IN on the Bluepill board. The MCU is configured to be driven by an oscillator, so the crystal mounted on the Bluepill does nothing.
* The PPS is connected to the CH1 input on TIM1.
* The VCO is controlled via PWM from CH2 of TIM1. The PWM signal is sent to a couple of low pass filters, giving a DC voltage.

The MCU's PLL increases the clock to 72 MHz, and TIM1 is then set up to count the internal 72 MHz clock, gated by the PPS pulse from the GPS module. This means it continually counts how many clock cycles pass between PPS pulses. This count is then used to adjust the VCO.

The VCO is adjusted based on the error detected between two pulses. If 72,000,001 clock cycles are counted between PPS pulses, the oscillator is running slightly fast, so the firmware lowers the VCO control voltage to nudge its frequency toward 72 MHz. Because the adjustments are small and the counter is always running, the error averages out over time. If the frequency is 72,000,000.01 Hz, one extra clock cycle will be counted every 100 seconds, causing a small adjustment (the smallest possible adjustment).

It's fairly slow to reach a steady state, and it can probably easily be sped up with a better algorithm.

The displayed PPB error is a long-running average. It counts the number of clock ticks over 128 seconds and compares it with the expected value (`128 * SYSCLK`).

### Building

#### Linux / OSX

Clone the repository, update the submodules, and configure the project with CMake (or just download a release). You should not need any other dependencies than `arm-none-eabi-gcc`. The Bluepill can be flashed in multiple ways; consult the Bluepill documentation for details. An OpenOCD configuration for connecting to the device via SWD using a J-Link adapter is included.

#### Windows

Developing and building on Windows can be done with Visual Studio Code and MSYS2:
* [Download and install VSCode](https://code.visualstudio.com/download)
* [Download and install MSYS2](https://www.msys2.org/)
* In a MSYS2 shell, run `pacman -S mingw-w64-x86_64-arm-none-eabi-gcc` to install arm-none-eabi-gcc toolchain and `pacman -S mingw-w64-x86_64-ninja` to install Ninja build system
* Add `C:\msys64\mingw64\bin` to your Windows PATH
* Clone the repository, update the submodules, and open the project in VSCode
* Install CMake VSCode extension
* Use the CMake pane in VSCode to build the project, or run `ninja` from the command line
* Run `arm-none-eabi-objcopy -O binary build/Release/gpsdo.elf build/Release/gpsdo.bin` in VSCode terminal to convert elf file in bin file

### GPS passthrough

Instead of using the USB, I have added GPS passthrough on an unused UART. Pins PA2 (TX) and PA3 (RX) can be used to communicate with the GPS module. This is bidirectional, so the GPS can be used by a computer or configured via manufacturer software.
