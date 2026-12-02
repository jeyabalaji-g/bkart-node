const patientService = require("../services/patientService");

const getPatients = async (req, res) => {

    try {

        const patients = await patientService.getPatients();

        res.status(200).json({
            success: true,
            message: "Patients fetched successfully",
            data: patients
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }

};
const getAllPatients = async (req, res) => {

    try {

        const {
            page = 1,
            limit = 5,
            search = "",
            gender = "All",
            status = "All",
            sortby = "Newest"
        } = req.query;

        const result = await patientService.getAllPatients(
            page,
            limit,
            search,
            gender,
            status,
            sortby
        );

        res.status(200).json({
            success: true,
            message: "Patients fetched successfully",
            data: result
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }

};

const getPatientById = async (req,res)=>
{
    try {

        const patient = req.params.id;

        const result = await patientService.getPatientById(patient);

        res.status(201).json({
            success: true,
            message: "Patient Fetch successfully",
            patient: result
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}



const addPatient = async (req, res) => {

    try {

        const patient = req.body;

        const result = await patientService.addPatient(patient);

        res.status(201).json({
            success: true,
            message: "Patient added successfully",
            patientId: result.insertId
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }

};
const updatePatient = async (req,res) =>
{
        try {

        const patient = req.body;
        const id  = req.params.id;
        const result = await patientService.updatePatient(patient,id);

        res.status(201).json({
            success: true,
            message: "Patient Updated successfully",
            patientId: result.insertId
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}
const deletePatient = async (req, res) => {

    try {

        const id = req.params.id;

        await patientService.deletePatient(id);

        res.status(200).json({
            success: true,
            message: "Patient deleted successfully"
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }

};


module.exports = {
    getPatients,
    getAllPatients,
    addPatient,
    getPatientById,
    updatePatient,
    deletePatient
};