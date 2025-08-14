import 'dotenv/config';
import { googleAI } from '@genkit-ai/googleai';
import { genkit } from 'genkit/beta'; // chat is a beta feature
import pdf from 'pdf-parse';
import fs from 'fs';
import { createInterface } from 'node:readline/promises';
import * as flags from "flg";

flags.defineString("f", "./sample.pdf", "Path to the PDF file to load");
const defaultPrompt = `Prompt prefix to use when asking questions about the PDF.
Sample prompt:
Write python code based on the contents of this PDF file. Only respond with the code, do not include any explanations.

The PDF is documentation for sending and receiving messages to a LED sign using a serial port in Python.

The class for sending messages is called LEDSign, and it has methods for reading and writing commands to the sign. The class uses the serial library to communicate with the sign over a specified serial port.

class LEDSign:
  import serial
  import time

  # --- Alpha Protocol Control Characters (from Appendix H: ISO ASCII table) ---
  NUL = b'\x00' # Null (used for autobauding)
  SOH = b'\x01' # Start Of Header
  STX = b'\x02' # Start of Text
  EOT = b'\x04' # End Of Transmission

  # --- Command Components ---
  WRITE_TEXT_FILE = b'A'  # 41H
  READ_TEXT_FILE = b'B'   # 42H
  WRITE_SPECIAL_FUNCTION = b'E' # 45H
  READ_SPECIAL_FUNCTION = b'F'  # 46H
  WRITE_STRING_FILE = b'G' # 47H
  READ_STRING_FILE = b'H'  # 48H
  WRITE_SMALL_DOTS_PICTURE = b'I' # 49H
  READ_SMALL_DOTS_PICTURE = b'J'  # 4AH
  WRITE_RGB_DOTS_PICTURE = b'K' # 4BH
  READ_RGB_DOTS_PICTURE = b'L'  # 4CH
  WRITE_LARGE_DOTS_PICTURE = b'M' # 4DH
  READ_LARGE_DOTS_PICTURE = b'N'  # 4EH
  WRITE_ALPHAVISION_BULLETIN = b'O' # 4FH
  SET_TIMEOUT_MESSAGE = b'T' # 54H

  # Type Codes (from document Table 5: Type Codes)
  ALL_SIGNS_Z = b'Z'  # 5AH - All signs
  
  # Default File Label (from document Appendix A: Valid File Labels)
  DEFAULT_FILE_LABEL = b'A'
  # 5 NUL characters for autobauding (as per Alpha Protocol spec)
  autobaud_nuls = NUL * 5

  # Sign Address: "00" (30H 30H) - Broadcast to all addresses (from Table 4)
  sign_address = b'00'

  SERIAL_PORT = 'COM1'  # Change this to your serial port (e.g., 'COM1' on Windows, '/dev/ttyUSB0' on Linux)
  BAUD_RATE = 9600     # Common baud rates: 1200, 2400, 4800, 9600, 19200, 38400

  def __init__(self, port=SERIAL_PORT, baudrate=BAUD_RATE):
    try:
      # Open the serial port
      self.ser = serial.Serial(
        port=port,
        baudrate=baudrate,
      )

      if self.ser.is_open:
        print(f"\nSuccessfully opened serial port {SERIAL_PORT}")
    except serial.SerialException as e:
      print(f"Error opening serial port {SERIAL_PORT}: {e}")
    except Exception as e:
      print(f"Unexpected error: {e}")

  def write_command(self, command: str):
    try:
      self.ser.write(message)
      time.sleep(0.1)  # Wait for the message to be sent
      print(f"Message sent: {command}")
    catch serial.SerialException as e:
      print(f"Error sending message: {e}")
    except Exception as e:
      print(f"Unexpected error: {e}")
  
  def read_command(self, command: str) -> str:
    try:
      self.ser.write(command.encode())
      time.sleep(0.1)  # Wait for the message to be sent
      response = self.ser.read_until(b'\n')  # Read until newline character
      return response.decode().strip()
    except serial.SerialException as e:
      print(f"Error reading message: {e}")
    except Exception as e:
      print(f"Unexpected error: {e}")
`;
flags.defineString("p", "Prompt prefix to use when asking questions about the PDF", defaultPrompt);
flags.parse();

const ai = genkit({
  plugins: [googleAI()],
  model: googleAI.model('gemini-2.5-flash'),
});

(async () => {
  try {
    const filePath = flags.get("f") as string;
    if (!filePath) {
      console.error("Please provide a PDF file path using the -f flag.");
      process.exit(1);
    }

    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdf(dataBuffer);
    console.log(`PDF loaded. Number of pages: ${data.numpages}`);
    console.log(`Text length: ${data.text.length} characters`);

    const prefix = flags.get("p") as string;
    const prompt = `
      ${prefix}
      Context:
      ${data.text}
    `;

    const chat = ai.chat({
      system: prompt,
    });

    const { text } = await chat.send(`
      Write a python class called WriteTextCommand that accepts text in the initalizer and has a method called to_command_packet 
      that returns a byte string that can be sent to the LED sign to display the text. The command packet should include the 
      autobaud_nuls, type_code, sign_address, and the text encoded in ISO-8859-1 (Latin-1) encoding. Only output the class no examples.
      Use LEDSign class for Alpha Protocol Control Characters constants.
      Do not rewrite the LEDSign class and do not output.
    `);
    console.log(text);

    console.log("Goodbye!");
    process.exit(0);
  } catch (error) {
    console.error('Error parsing PDF or interacting with Genkit:', error);
  }
})();

